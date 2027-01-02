/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: commands.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Commands available to the front-end. See `src/renderer/api`.

use std::sync::Arc;
use std::time::Duration;

use anyhow::Context;
use percent_encoding::percent_decode;
use serde::{Serialize, Serializer};
use serde_json::{Value, json};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Emitter, EventTarget, Manager, State, WebviewWindow};
use tauri_plugin_notification::NotificationExt;

use crate::chat::{Chat, ChatStatus};
use crate::clock::Clock;
use crate::connection::{
    Client, CommandResult, ConnectionSettings, ConnectionStatus, Keyword, KeywordChanges, Reply,
};
use crate::scripts::{self, ScriptInfo, ScriptSettings, Scripts};
use crate::secrets::Secrets;
use crate::sounds::{SoundEvent, Sounds};
use crate::store::Store;
use crate::updates::{ReleaseNotes, UpdateStatus, Updates};
use crate::{STORE_CHANGED_EVENT, chat, download, files, menu, tunnels, updates, windows};

/// An error whose message is sent to the front-end.
#[derive(Debug)]
pub struct Error(anyhow::Error);

impl<E: Into<anyhow::Error>> From<E> for Error {
    fn from(error: E) -> Self {
        Self(error.into())
    }
}

impl Serialize for Error {
    fn serialize<S: Serializer>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error> {
        serializer.serialize_str(&format!("{:#}", self.0))
    }
}

type Result<T> = std::result::Result<T, Error>;

#[derive(Serialize)]
pub struct Config {
    values: Value,
    defaults: Value,
}

#[tauri::command]
pub fn store_load(store: State<Store>) -> Config {
    Config {
        values: store.all(),
        defaults: store.defaults().clone(),
    }
}

#[tauri::command]
pub fn store_set(window: WebviewWindow, store: State<Store>, key: &str, value: Value) {
    store.set(key, value);
    notify_store_change(window.app_handle(), key, Some(window.label()));
}

#[tauri::command]
pub fn store_delete(window: WebviewWindow, store: State<Store>, key: &str) {
    store.delete(key);
    notify_store_change(window.app_handle(), key, Some(window.label()));
}

/// Restores the default configuration.
#[tauri::command]
pub fn store_clear(window: WebviewWindow, store: State<Store>) {
    store.clear();
    notify_store_change(window.app_handle(), "", Some(window.label()));
}

/// Tells the windows, and the menu. An empty key means all the configuration. The window
/// that makes the change (`source`) has already applied it, and sending it back could undo
/// what the user has typed since then.
pub fn notify_store_change(app: &AppHandle, key: &str, source: Option<&str>) {
    emit_store_change(app, key, source);
    menu::update(app);
    windows::update_titles(app, key);
    updates::update_channel(app);
}

/// Tells only the windows. Unlike the menu, this does not need the main thread.
pub fn emit_store_change(app: &AppHandle, key: &str, source: Option<&str>) {
    let store = app.state::<Store>();
    let value = if key.is_empty() {
        Some(store.all())
    } else {
        store.get(key)
    };
    let payload = json!({ "key": key, "value": value });
    let result = app.emit_filter(
        STORE_CHANGED_EVENT,
        payload,
        |target| !matches!(target, EventTarget::WebviewWindow { label } if Some(label.as_str()) == source),
    );
    if let Err(error) = result {
        log::error!("Failed emitting {STORE_CHANGED_EVENT}: {error}");
    }
}

#[tauri::command]
pub fn connection_status(client: State<Client>) -> ConnectionStatus {
    client.status()
}

/// Connects with the current settings, replacing the existing connection.
#[tauri::command]
pub async fn connect(app: AppHandle) -> Result<()> {
    // The keychain can block, for example if it asks for permission.
    tauri::async_runtime::spawn_blocking(move || connect_blocking(&app)).await?
}

pub fn connect_blocking(app: &AppHandle) -> Result<()> {
    let connection = app.state::<Store>().get("connection").unwrap_or_default();
    let settings: ConnectionSettings =
        serde_json::from_value(connection.clone()).context("invalid connection settings")?;
    let password = app.state::<Secrets>().get(&settings);
    let handle = app.clone();
    app.state::<Client>().connect_or(
        settings,
        password,
        Box::new(move || tunnels::alternatives(&handle, &connection)),
    );
    Ok(())
}

#[tauri::command]
pub fn disconnect(client: State<Client>) {
    client.disconnect();
}

/// Stores the password for a connection.
#[tauri::command]
pub async fn set_password(
    app: AppHandle,
    connection: ConnectionSettings,
    password: String,
) -> Result<()> {
    Ok(tauri::async_runtime::spawn_blocking(move || {
        app.state::<Secrets>().set(&connection, &password)
    })
    .await?)
}

#[tauri::command]
pub async fn send_command(
    window: WebviewWindow,
    client: State<'_, Client>,
    scripts: State<'_, Scripts>,
    sounds: State<'_, Arc<Sounds>>,
    command: String,
    internal: bool,
) -> Result<CommandResult> {
    let label = window.label();
    scripts.check_command(label, &client.status().observatory, &command)?;
    // The log always shows what the scripts do.
    let internal = internal && !scripts::is_script(label);
    let result = client.send_command(&command, internal).await;
    // There is no reply, which would have the sound. The other windows only send valid
    // commands.
    if result.is_err() && windows::is_log(label) {
        sounds.play_event(SoundEvent::Error);
    }
    Ok(result?)
}

#[tauri::command]
pub async fn get_replies(client: State<'_, Client>) -> Result<Vec<Reply>> {
    Ok(client.replies())
}

/// Starts sending the changes in some keywords, and returns their current values.
#[tauri::command]
pub fn watch_keywords(client: State<Client>, names: Vec<String>) -> Vec<Keyword> {
    client.watch_keywords(&names)
}

#[tauri::command]
pub async fn keyword_history(client: State<'_, Client>, name: String) -> Result<Vec<Keyword>> {
    Ok(client.keyword_history(&name))
}

/// The keywords that have changed after an identifier, or all of them if it is zero.
#[tauri::command]
pub async fn keyword_changes(client: State<'_, Client>, since: u64) -> Result<KeywordChanges> {
    Ok(client.keyword_changes(since))
}

/// The seconds to add to the clock of the computer to get the UTC time, if known.
#[tauri::command]
pub async fn clock_offset(clock: State<'_, Clock>) -> Result<Option<f64>> {
    Ok(clock.offset().await)
}

/// Downloads a file from the web server of the observatory.
#[tauri::command]
pub async fn fetch_file(store: State<'_, Store>, path: String) -> Result<Response> {
    let url = files::url(&store, &path)?;
    Ok(Response::new(files::fetch(url).await?))
}

/// Opens a file in the web server of the observatory with the browser of the user.
#[tauri::command]
pub async fn open_in_browser(store: State<'_, Store>, path: String) -> Result<()> {
    let url = files::url(&store, &path)?;
    Ok(tauri_plugin_opener::open_url(
        url.as_str(),
        None::<&str>,
    )?)
}

/// Opens a link, from a message of the chat, with the browser of the user.
#[tauri::command]
pub async fn open_link(url: String) -> Result<()> {
    let url = files::link_url(&url)?;
    Ok(tauri_plugin_opener::open_url(
        url.as_str(),
        None::<&str>,
    )?)
}

/// Opens an image in the web server of the observatory with DS9.
#[tauri::command]
pub async fn open_in_ds9(store: State<'_, Store>, path: String) -> Result<()> {
    let url = files::url(&store, &path)?;
    let xpaset: String = store
        .get_as("guider.xpaset")
        .context("the path of xpaset is not configured")?;
    Ok(tauri::async_runtime::spawn_blocking(move || files::open_in_ds9(&xpaset, &url)).await??)
}

/// The unread messages of the chat, and whether it has its own window.
#[tauri::command]
pub fn chat_status(chat: State<Chat>) -> ChatStatus {
    chat.status()
}

/// Sets whether the main window, which calls this, is showing the tab of the chat.
#[tauri::command]
pub fn set_chat_tab_selected(app: AppHandle, is_selected: bool) {
    chat::set_tab_selected(&app, is_selected);
}

/// Shows a notification, unless the user is already using boson.
pub fn notify(app: &AppHandle, title: &str, body: &str) -> Result<()> {
    if !app.webview_windows().values().any(is_focused) {
        app.notification()
            .builder()
            .title(title)
            .body(body)
            .show()?;
    }
    Ok(())
}

pub fn is_focused(window: &WebviewWindow) -> bool {
    window.is_focused().unwrap_or(false)
}

/// Opens a window. Asynchronous because creating a window in a synchronous command can
/// block the application in some platforms.
#[tauri::command]
pub async fn open_window(app: AppHandle, name: String) -> Result<()> {
    Ok(windows::open(&app, &name)?)
}

/// Sets the height that the window needs to show all its contents. See `windows`.
#[tauri::command]
pub fn set_content_height(window: WebviewWindow, height: f64) -> Result<()> {
    Ok(windows::set_content_height(&window, height)?)
}

/// Shows all the contents of the window, after the user opens a section.
#[tauri::command]
pub fn show_all_contents(window: WebviewWindow) {
    windows::show_all_contents(&window);
}

/// The names of the sound files.
#[tauri::command]
pub fn list_sounds(sounds: State<Arc<Sounds>>) -> Vec<String> {
    sounds.files().list()
}

/// Plays a sound file, even if the sounds are muted.
#[tauri::command]
pub fn play_sound(sounds: State<Arc<Sounds>>, name: &str) -> Result<()> {
    Ok(sounds.play(name)?)
}

/// Adds a sound file. The body is its contents, and the `name` header its name.
#[tauri::command]
pub async fn add_sound(sounds: State<'_, Arc<Sounds>>, request: Request<'_>) -> Result<()> {
    let name = request.headers().get("name").context("missing name")?;
    let name = percent_decode(name.as_bytes()).decode_utf8()?.into_owned();
    let InvokeBody::Raw(data) = request.body() else {
        return Err(anyhow::anyhow!("invalid sound file").into());
    };
    Ok(sounds.files().add(&name, data.clone())?)
}

/// Asks the user where to save a text. Returns the name of the file, or nothing if they
/// cancel. The front-end cannot choose the file, only suggest its name.
#[tauri::command]
pub async fn save_text(
    window: WebviewWindow,
    name: String,
    text: String,
) -> Result<Option<String>> {
    Ok(download::save_text(window, name, text).await?)
}

#[tauri::command]
pub fn update_status(updates: State<Updates>) -> UpdateStatus {
    updates.status()
}

/// What has changed until the last update that was found.
#[tauri::command]
pub async fn release_notes(app: AppHandle) -> Result<Vec<ReleaseNotes>> {
    Ok(updates::release_notes(&app).await?)
}

/// Installs the last update that was found, and starts the application again.
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<()> {
    Ok(updates::install(&app).await?)
}

/// The script in this window.
#[tauri::command]
pub fn script_info(window: WebviewWindow, scripts: State<Scripts>) -> Result<ScriptInfo> {
    Ok(scripts.info(window.label())?)
}

/// The settings of all the external scripts, for the preferences.
#[tauri::command]
pub fn script_settings(scripts: State<Scripts>) -> Vec<ScriptSettings> {
    scripts.settings()
}

/// Fails if this window cannot send a command. Used in the dry runs of the scripts.
#[tauri::command]
pub fn check_command(
    window: WebviewWindow,
    client: State<Client>,
    scripts: State<Scripts>,
    command: &str,
) -> Result<()> {
    Ok(scripts.check_command(
        window.label(),
        &client.status().observatory,
        command,
    )?)
}

/// Waits some time, in milliseconds. The timers of the windows that are not visible can be
/// delayed.
#[tauri::command]
pub async fn sleep(duration: u64) {
    tokio::time::sleep(Duration::from_millis(duration)).await;
}
