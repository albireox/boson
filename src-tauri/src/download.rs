/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: download.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Saves the logs of the session, or a text, in a file chosen by the user.

use std::path::Path;

use anyhow::{Context, Error};
use rfd::{AsyncFileDialog, AsyncMessageDialog, MessageLevel};
use tauri::{AppHandle, Manager, WebviewWindow};
use tokio::sync::oneshot;

use crate::connection::Client;

const TITLE: &str = "Download logs";

/// Asks where to save the logs, and saves them. Returns immediately. It has to be called in
/// the main thread. In macOS the dialog is part of `window`, or of another one if missing.
pub fn download_logs(app: &AppHandle, window: Option<WebviewWindow>) {
    let name = match app.state::<Client>().session_log() {
        Ok(log) => log.name().to_string(),
        Err(error) => return show_error(app, error),
    };

    let mut dialog = AsyncFileDialog::new()
        .set_title(TITLE)
        .set_file_name(name)
        .add_filter("Logs", &["log", "txt"])
        .set_can_create_directories(true);
    if let Ok(directory) = app.path().download_dir() {
        dialog = dialog.set_directory(directory);
    }
    if let Some(window) = &window {
        dialog = dialog.set_parent(window);
    }

    let choice = dialog.save_file();
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        // It is missing if the user cancels.
        let Some(file) = choice.await else { return };
        // The file can be large.
        tauri::async_runtime::spawn_blocking(move || {
            if let Err(error) = save(&app, file.path()) {
                show_error(&app, error);
            }
        });
    });
}

/// Also includes what was received while the dialog was open.
fn save(app: &AppHandle, path: &Path) -> anyhow::Result<()> {
    app.state::<Client>().session_log()?.save(path)?;
    log::info!("Saved the logs in {}.", path.display());
    Ok(())
}

/// Asks where to save a text, and saves it. Returns the name of the file, or nothing if the
/// user cancels. The dialog asks before replacing a file.
pub async fn save_text(
    window: WebviewWindow,
    name: String,
    text: String,
) -> anyhow::Result<Option<String>> {
    let (sender, receiver) = oneshot::channel();
    let parent = window.clone();
    // The dialogs can only be created there.
    window.run_on_main_thread(move || {
        let choice = AsyncFileDialog::new()
            .set_title("Save as")
            .set_file_name(name)
            .set_can_create_directories(true)
            .set_parent(&parent)
            .save_file();
        // It is only closed if the command was cancelled.
        let _ = sender.send(choice);
    })?;

    let Some(file) = receiver.await?.await else {
        return Ok(None);
    };
    let name = file.file_name();
    tauri::async_runtime::spawn_blocking(move || {
        std::fs::write(file.path(), text)
            .with_context(|| format!("could not save {}", file.file_name()))
    })
    .await??;
    Ok(Some(name))
}

fn show_error(app: &AppHandle, error: Error) {
    log::error!("Failed downloading the logs: {error:#}");
    let result = app.run_on_main_thread(move || {
        let dialog = AsyncMessageDialog::new()
            .set_level(MessageLevel::Error)
            .set_title(TITLE)
            .set_description(format!("{error:#}"))
            .show();
        tauri::async_runtime::spawn(dialog);
    });
    if let Err(error) = result {
        log::error!("Failed showing an error: {error}");
    }
}
