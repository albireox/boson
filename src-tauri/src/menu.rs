/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: menu.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The application menu.

use serde_json::json;
use tauri::menu::{
    CheckMenuItem, CheckMenuItemBuilder, Menu, MenuBuilder, MenuEvent, MenuItemBuilder,
    PredefinedMenuItem, SubmenuBuilder,
};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

use crate::connection::Client;
use crate::store::Store;
use crate::{CLEAR_REPLIES_EVENT, commands, scripts, updates, windows};

const PREFERENCES: &str = "preferences";
const CHECK_UPDATES: &str = "check-updates";
const MUTE_SOUNDS: &str = "mute-sounds";
const SAVE_WINDOWS: &str = "save-windows";
const MUTED_KEY: &str = "audio.muted";
const CLEAR_LOGS: &str = "clear-logs";
const NEW_LOG: &str = "new-log";
const MAIN_WINDOW: &str = "main-window";
const SCRIPTS: &str = "scripts";
const RELOAD: &str = "reload";
#[cfg(debug_assertions)]
const DEV_TOOLS: &str = "dev-tools";

/// The item to mute the sounds, which has to match the configuration.
struct MuteItem(CheckMenuItem<tauri::Wry>);

pub fn build(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let item = |id: &str, text: &str, accelerator: &str| {
        MenuItemBuilder::with_id(id, text)
            .accelerator(accelerator)
            .build(app)
    };

    let mute = CheckMenuItemBuilder::with_id(MUTE_SOUNDS, "Mute sounds")
        .accelerator("CmdOrCtrl+Shift+M")
        .build(app)?;
    app.manage(MuteItem(mute.clone()));

    let boson = SubmenuBuilder::new(app, "boson");
    #[cfg(target_os = "macos")]
    let boson = boson.about(None).separator();
    let boson = boson
        .item(&item(
            PREFERENCES,
            "Preferences ...",
            "CmdOrCtrl+,",
        )?)
        .text(CHECK_UPDATES, "Check for updates ...")
        .separator()
        .item(&mute)
        .text(SAVE_WINDOWS, "Save window positions")
        .text(CLEAR_LOGS, "Clear logs")
        .separator();
    #[cfg(target_os = "macos")]
    let boson = boson
        .services()
        .separator()
        .hide()
        .hide_others()
        .show_all()
        .separator();
    let boson = boson.quit().build()?;

    let edit = SubmenuBuilder::new(app, "Edit")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all()
        .build()?;

    let view = SubmenuBuilder::new(app, "View")
        .item(&item(RELOAD, "Reload window", "CmdOrCtrl+R")?)
        .fullscreen();
    #[cfg(debug_assertions)]
    let view = view.item(&item(
        DEV_TOOLS,
        "Open Developer Tools",
        "CmdOrCtrl+Alt+I",
    )?);
    let view = view.build()?;

    let tools = SubmenuBuilder::new(app, "Tools")
        .item(&item(
            NEW_LOG,
            "New log window ...",
            "CmdOrCtrl+N",
        )?)
        .separator()
        .text("alerts", "Alerts")
        .text("chat", "Chat")
        .text("collimate", "Collimate")
        .text("focus_plot", "Focus plot")
        .item(&item("FPS", "FPS", "CmdOrCtrl+Shift+F")?)
        .item(&item("guider", "Guider", "CmdOrCtrl+Shift+G")?)
        .item(&item("HAL", "HAL", "CmdOrCtrl+Shift+H")?)
        .item(&item(
            "snapshots",
            "Snapshots",
            "CmdOrCtrl+Shift+S",
        )?)
        .build()?;

    let tcc = SubmenuBuilder::new(app, "TCC")
        .text("fiducials", "Fiducials")
        .text("interlocks", "Interlocks")
        .text("mcp", "MCP")
        .text("mirrorstatus", "Mirror status")
        .text("slew", "Slews and offsets")
        .text("status", "Status")
        .build()?;

    let instruments = SubmenuBuilder::new(app, "Instruments")
        .text("apogee", "APOGEE")
        .text("boss", "BOSS")
        .text("bossmonitor", "BOSS monitor")
        .build()?;

    let scripts = SubmenuBuilder::with_id(app, SCRIPTS, "Scripts")
        .text("versions", "Get versions")
        .text("function_log", "Log function")
        .text("loop_commands", "Loop commands")
        .text("test_actors", "Test actors")
        .build()?;

    let window = SubmenuBuilder::new(app, "Window")
        .text(MAIN_WINDOW, "Main window")
        .separator()
        .minimize()
        .close_window()
        .build()?;

    MenuBuilder::new(app)
        .items(&[
            &boson,
            &edit,
            &view,
            &tools,
            &tcc,
            &instruments,
            &scripts,
            &window,
        ])
        .build()
}

/// Adds the external scripts to their menu, after those included in boson.
pub fn add_scripts(app: &AppHandle, scripts: &[(String, String)]) -> tauri::Result<()> {
    let menu = app.menu().and_then(|menu| menu.get(SCRIPTS));
    let Some(menu) = menu.as_ref().and_then(|menu| menu.as_submenu()) else {
        return Ok(());
    };
    if !scripts.is_empty() {
        menu.append(&PredefinedMenuItem::separator(app)?)?;
    }
    for (label, name) in scripts {
        menu.append(&MenuItemBuilder::with_id(label, name).build(app)?)?;
    }
    Ok(())
}

/// Updates the items that show a value of the configuration.
pub fn update(app: &AppHandle) {
    if let Err(error) = app.state::<MuteItem>().0.set_checked(is_muted(app)) {
        log::error!("Failed updating the menu: {error}");
    }
}

fn is_muted(app: &AppHandle) -> bool {
    app.state::<Store>().get_as(MUTED_KEY).unwrap_or(false)
}

pub fn handle_event(app: &AppHandle, event: MenuEvent) {
    let result = match event.id().as_ref() {
        PREFERENCES => windows::open(app, "preferences"),
        NEW_LOG => windows::open(app, "log"),
        MAIN_WINDOW => windows::open(app, "main"),
        CHECK_UPDATES => {
            // The result is shown in the main window.
            let handle = app.clone();
            tauri::async_runtime::spawn(async move { updates::check(&handle, true).await });
            windows::open(app, "main")
        }
        MUTE_SOUNDS => {
            let is_muted = is_muted(app);
            app.state::<Store>().set(MUTED_KEY, json!(!is_muted));
            commands::notify_store_change(app, MUTED_KEY, None);
            Ok(())
        }
        SAVE_WINDOWS => {
            windows::save_all(app);
            Ok(())
        }
        CLEAR_LOGS => {
            app.state::<Client>().clear_replies();
            app.emit(CLEAR_REPLIES_EVENT, ()).map_err(Into::into)
        }
        RELOAD => match focused_window(app) {
            Some(window) => window.reload().map_err(Into::into),
            None => Ok(()),
        },
        #[cfg(debug_assertions)]
        DEV_TOOLS => {
            if let Some(window) = focused_window(app) {
                window.open_devtools();
            }
            Ok(())
        }
        // The ID of the items that open a window is its name.
        name if windows::exists(name) || scripts::is_script(name) => windows::open(app, name),
        _ => Ok(()),
    };

    if let Err(error) = result {
        log::error!(
            "Menu action {} failed: {error:#}",
            event.id().as_ref()
        );
    }
}

fn focused_window(app: &AppHandle) -> Option<WebviewWindow> {
    app.webview_windows()
        .into_values()
        .find(|window| window.is_focused().unwrap_or(false))
}
