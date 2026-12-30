/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: lib.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Backend of boson, the SDSS observer graphical user interface.
//!
//! - [`connection`]: connection to the SDSS RabbitMQ exchange or the Tron hub.
//! - [`store`]: persistent configuration.
//! - `download`: saves the logs in a file.
//! - `files`: files in the web server of the observatory.
//! - `secrets`: passwords, kept in the system keychain.
//! - `scripts`: external scripts, and what they can do.
//! - `windows` and `menu`: window management.
//! - `chat`: the unread messages of the chat.
//! - `tunnels`: the tunnel to the other observatory, used if the current one fails.
//! - `commands`: functions that the front-end can call.

mod arrange;
mod chat;
mod clock;
mod commands;
pub mod connection;
mod download;
mod files;
mod fit;
mod menu;
mod scripts;
mod secrets;
mod sounds;
pub mod store;
mod tunnels;
mod updates;
mod windows;

use std::sync::Arc;
use std::sync::atomic::Ordering;

use tauri::{AppHandle, Emitter, Manager, RunEvent};

use crate::chat::Chat;
use crate::connection::{Client, ConnectionState, Event};
use crate::scripts::Scripts;
use crate::secrets::Secrets;
use crate::sounds::Sounds;
use crate::store::Store;
use crate::updates::Updates;
use crate::windows::{Fits, Quitting};

// Events sent to the front-end. Keep in sync with `src/renderer/api`.
const CONNECTION_STATUS_EVENT: &str = "connection-status";
const REPLIES_EVENT: &str = "replies";
const KEYWORDS_EVENT: &str = "keywords";
const CLEAR_REPLIES_EVENT: &str = "clear-replies";
const STORE_CHANGED_EVENT: &str = "store-changed";
const UPDATE_STATUS_EVENT: &str = "update-status";
const CHAT_STATUS_EVENT: &str = "chat-status";

const DEFAULT_MAX_MESSAGES: usize = 50_000;

/// Runs the application.
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_notification::init())
        .register_uri_scheme_protocol(scripts::PROTOCOL, |context, request| {
            scripts::serve(&context, request.uri().path())
        })
        .menu(menu::build)
        .on_menu_event(menu::handle_event)
        .invoke_handler(tauri::generate_handler![
            commands::store_load,
            commands::store_set,
            commands::store_delete,
            commands::store_clear,
            commands::connection_status,
            commands::connect,
            commands::disconnect,
            commands::set_password,
            commands::send_command,
            commands::get_replies,
            commands::watch_keywords,
            commands::keyword_history,
            commands::keyword_changes,
            commands::clock_offset,
            commands::fetch_file,
            commands::open_in_browser,
            commands::open_link,
            commands::open_in_ds9,
            commands::chat_status,
            commands::set_chat_tab_selected,
            commands::open_window,
            commands::set_content_height,
            commands::show_all_contents,
            commands::list_sounds,
            commands::play_sound,
            commands::add_sound,
            commands::save_text,
            commands::update_status,
            commands::release_notes,
            commands::install_update,
            commands::script_info,
            commands::script_settings,
            commands::check_command,
            commands::sleep,
        ])
        .setup(|app| Ok(setup(app.handle())?))
        .build(tauri::generate_context!())
        .expect("error while building the application");

    app.run(|app, event| match event {
        // In macOS applications keep running without windows. The code is only set when
        // the application is asked to quit.
        #[cfg(target_os = "macos")]
        RunEvent::ExitRequested {
            code: None, api, ..
        } => api.prevent_exit(),
        RunEvent::ExitRequested { .. } => set_quitting(app),
        #[cfg(target_os = "macos")]
        RunEvent::Reopen {
            has_visible_windows: false,
            ..
        } => {
            if let Err(error) = windows::open(app, "main") {
                log::error!("Failed opening the main window: {error:#}");
            }
        }
        RunEvent::Exit => {
            set_quitting(app);
            if let Err(error) = app.state::<Store>().save() {
                log::error!("Failed saving the configuration: {error:#}");
            }
        }
        _ => {}
    });
}

fn setup(app: &AppHandle) -> anyhow::Result<()> {
    let config_dir = app.path().app_config_dir()?;
    let store = Store::load(&config_dir.join("config.json"));
    let resource_dir = app.path().resource_dir().unwrap_or_else(|error| {
        log::error!("Failed finding the resources: {error}");
        Default::default()
    });
    let sounds = Arc::new(Sounds::new(
        store.clone(),
        resource_dir.join("sounds"),
        config_dir.join("sounds"),
    ));
    let max_messages = store
        .get_as("log.maxMessages")
        .unwrap_or(DEFAULT_MAX_MESSAGES);

    let handle = app.clone();
    let runtime = tauri::async_runtime::handle().inner().clone();
    let client_sounds = sounds.clone();
    let client = Client::new(runtime, max_messages, move |event| {
        match &event {
            Event::Status(status) if status.state != ConnectionState::Connected => {
                client_sounds.reset();
            }
            Event::Replies(replies) => client_sounds.process(replies),
            _ => {}
        }
        match &event {
            Event::Status(status) => chat::set_connection(&handle, status),
            Event::Replies(replies) => chat::process(&handle, replies),
            _ => {}
        }
        let result = match event {
            Event::Status(status) => {
                menu::set_connection(&handle);
                handle.emit(CONNECTION_STATUS_EVENT, status)
            }
            Event::Replies(replies) => handle.emit(REPLIES_EVENT, replies),
            Event::Keywords(keywords) => {
                menu::process(&handle, &keywords);
                handle.emit(KEYWORDS_EVENT, keywords)
            }
        };
        if let Err(error) = result {
            log::error!("Failed emitting an event: {error}");
        }
    });

    match store.get_as("actors") {
        Some(actors) => client.set_actors(actors),
        None => log::error!("The lists of actors in the configuration are not valid."),
    }

    match app.path().app_cache_dir() {
        Ok(directory) => client.record_in(directory),
        Err(error) => log::error!("The logs will not be recorded: {error}"),
    }

    let scripts = Scripts::new(
        config_dir.join("scripts"),
        menu::script_names().collect(),
    );
    menu::add_scripts(app, scripts.list())?;
    app.manage(scripts);
    app.manage(store);
    app.manage(sounds);
    app.manage(client);
    app.manage(Chat::default());
    app.manage(clock::Clock::default());
    menu::update(app);
    app.manage(Secrets::default());
    app.manage(Quitting::default());
    app.manage(Updates::default());
    app.manage(Fits::default());

    windows::restore(app)?;
    updates::start(app);

    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        if let Err(error) = commands::connect_blocking(&app) {
            log::error!("Failed connecting: {error:?}");
        }
    });

    Ok(())
}

fn set_quitting(app: &AppHandle) {
    app.state::<Quitting>().0.store(true, Ordering::Relaxed);
}
