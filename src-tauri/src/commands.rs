/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: commands.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Commands available to the front-end. See `src/renderer/api`.

use anyhow::Context;
use serde::{Serialize, Serializer};
use serde_json::{Value, json};
use tauri::{AppHandle, Emitter, EventTarget, Manager, State, WebviewWindow};

use crate::connection::{Client, CommandResult, ConnectionSettings, ConnectionStatus, Reply};
use crate::secrets::Secrets;
use crate::store::Store;
use crate::{STORE_CHANGED_EVENT, windows};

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
    notify_store_change(&window, &store, key);
}

#[tauri::command]
pub fn store_delete(window: WebviewWindow, store: State<Store>, key: &str) {
    store.delete(key);
    notify_store_change(&window, &store, key);
}

/// Restores the default configuration.
#[tauri::command]
pub fn store_clear(window: WebviewWindow, store: State<Store>) {
    store.clear();
    notify_store_change(&window, &store, "");
}

/// Tells the other windows. An empty key means all the configuration. The window that
/// makes the change has already applied it, and sending it back could undo what the user
/// has typed since then.
fn notify_store_change(window: &WebviewWindow, store: &Store, key: &str) {
    let value = if key.is_empty() {
        Some(store.all())
    } else {
        store.get(key)
    };
    let payload = json!({ "key": key, "value": value });
    let source = window.label();
    let result = window.emit_filter(
        STORE_CHANGED_EVENT,
        payload,
        |target| !matches!(target, EventTarget::WebviewWindow { label } if label == source),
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
    let settings: ConnectionSettings =
        serde_json::from_value(app.state::<Store>().get("connection").unwrap_or_default())
            .context("invalid connection settings")?;
    let password = app.state::<Secrets>().get(&settings);
    app.state::<Client>().connect(settings, password);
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
pub async fn send_command(client: State<'_, Client>, command: String) -> Result<CommandResult> {
    Ok(client.send_command(&command).await?)
}

#[tauri::command]
pub async fn get_replies(client: State<'_, Client>) -> Result<Vec<Reply>> {
    Ok(client.replies())
}

/// Opens a window. Asynchronous because creating a window in a synchronous command can
/// block the application in some platforms.
#[tauri::command]
pub async fn open_window(app: AppHandle, name: String) -> Result<()> {
    Ok(windows::open(&app, &name)?)
}
