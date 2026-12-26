/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: updates.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Updates of the application, which are in the GitHub releases. boson looks for them by
//! itself, but only downloads and installs one when the user asks for it.

use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use anyhow::{Context, Result, bail};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Error, Update, UpdaterExt};

use crate::store::Store;
use crate::{UPDATE_STATUS_EVENT, commands};

/// Whether boson looks for updates by itself.
const AUTOMATIC_KEY: &str = "updates.automatic";
const CHECK_INTERVAL: Duration = Duration::from_secs(3600);
/// Maximum time to find out if there is an update, but not to download it.
const CHECK_TIMEOUT: Duration = Duration::from_secs(30);

#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[serde(tag = "state", rename_all = "camelCase")]
pub enum UpdateStatus {
    /// There is nothing to tell the user.
    #[default]
    Idle,
    Checking,
    UpToDate {
        version: String,
    },
    Available {
        version: String,
    },
    /// The progress is a percentage. It is missing if the size is not known.
    Installing {
        version: String,
        progress: Option<u8>,
    },
    Failed {
        message: String,
    },
}

#[derive(Default)]
struct State {
    status: UpdateStatus,
    /// The last update that was found.
    update: Option<Update>,
}

#[derive(Default)]
pub struct Updates(Mutex<State>);

impl Updates {
    fn lock(&self) -> MutexGuard<'_, State> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn status(&self) -> UpdateStatus {
        self.lock().status.clone()
    }
}

/// Starts looking for updates periodically. Not during development, since the updates
/// replace the application.
pub fn start(app: &AppHandle) {
    if tauri::is_dev() {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            let is_automatic = app.state::<Store>().get_as(AUTOMATIC_KEY);
            if is_automatic.unwrap_or(true) {
                check(&app, false).await;
            }
            tokio::time::sleep(CHECK_INTERVAL).await;
        }
    });
}

/// Looks for an update. If the user did not ask for it (`is_manual`), only an update that
/// they do not know about is reported.
pub async fn check(app: &AppHandle, is_manual: bool) {
    let updates = app.state::<Updates>();
    {
        let mut state = updates.lock();
        if matches!(
            state.status,
            UpdateStatus::Checking | UpdateStatus::Installing { .. }
        ) {
            return;
        }
        if is_manual {
            state.status = UpdateStatus::Checking;
        }
    }
    emit_status(app);

    let result = find_update(app).await;
    if let Err(error) = &result {
        log::warn!("Failed checking for updates: {error:#}");
    }

    let mut new_version = None;
    {
        let mut state = updates.lock();
        let previous = state.update.as_ref().map(|update| update.version.clone());
        // The user may have asked for something else in the meantime.
        let is_busy = !is_manual
            && matches!(
                state.status,
                UpdateStatus::Checking | UpdateStatus::Installing { .. }
            );
        if is_busy {
            return;
        }
        match result {
            Ok(Some(update)) => {
                let version = update.version.clone();
                if !is_manual && previous.as_ref() != Some(&version) {
                    new_version = Some(version.clone());
                }
                state.update = Some(update);
                state.status = UpdateStatus::Available { version };
            }
            Ok(None) if is_manual => {
                state.update = None;
                state.status = UpdateStatus::UpToDate {
                    version: app.package_info().version.to_string(),
                };
            }
            Err(error) if is_manual => {
                state.status = UpdateStatus::Failed {
                    message: format!("Could not check for updates: {error:#}"),
                };
            }
            _ => {}
        }
    }
    emit_status(app);

    if let Some(version) = new_version {
        let body = format!("boson {version} is available. Install it from the main window.");
        if let Err(error) = commands::notify(app, "Update available", &body) {
            log::warn!("Failed showing a notification: {error:?}");
        }
    }
}

async fn find_update(app: &AppHandle) -> Result<Option<Update>> {
    let updater = app.updater_builder().timeout(CHECK_TIMEOUT).build()?;
    updater.check().await.map_err(|error| match error {
        // Also when the last release does not have the file with the updates.
        Error::ReleaseNotFound => anyhow::anyhow!("the list of updates is not available"),
        error => error.into(),
    })
}

/// Installs the update that was found and starts the application again.
pub async fn install(app: &AppHandle) -> Result<()> {
    let updates = app.state::<Updates>();
    let mut update = {
        let mut state = updates.lock();
        if matches!(state.status, UpdateStatus::Installing { .. }) {
            bail!("the update is already being installed");
        }
        let update = state.update.clone().context("there is no update")?;
        state.status = UpdateStatus::Installing {
            version: update.version.clone(),
            progress: None,
        };
        update
    };
    emit_status(app);

    // Only for the check. The download can take longer.
    update.timeout = None;
    log::info!("Installing boson {}.", update.version);
    if let Err(error) = download_and_install(app, update).await {
        log::error!("Failed installing the update: {error:#}");
        updates.lock().status = UpdateStatus::Failed {
            message: format!("Could not install the update: {error:#}"),
        };
        emit_status(app);
        return Ok(());
    }

    app.request_restart();
    Ok(())
}

async fn download_and_install(app: &AppHandle, update: Update) -> Result<()> {
    let updates = app.state::<Updates>();
    let mut received = 0;
    let on_chunk = |size: usize, total: Option<u64>| {
        received += size as u64;
        let progress = percentage(received, total);
        let status = UpdateStatus::Installing {
            version: update.version.clone(),
            progress,
        };
        let mut state = updates.lock();
        if state.status != status {
            state.status = status;
            drop(state);
            emit_status(app);
        }
    };
    let data = update.download(on_chunk, || {}).await?;

    // It can ask for the password of an administrator, and waits for it.
    tauri::async_runtime::spawn_blocking(move || update.install(data)).await??;
    Ok(())
}

fn percentage(received: u64, total: Option<u64>) -> Option<u8> {
    let total = total.filter(|total| *total > 0)?;
    u8::try_from(received.min(total) * 100 / total).ok()
}

fn emit_status(app: &AppHandle) {
    let status = app.state::<Updates>().status();
    if let Err(error) = app.emit(UPDATE_STATUS_EVENT, status) {
        log::error!("Failed emitting {UPDATE_STATUS_EVENT}: {error}");
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn calculates_progress() {
        assert_eq!(percentage(0, Some(200)), Some(0));
        assert_eq!(percentage(101, Some(200)), Some(50));
        assert_eq!(percentage(300, Some(200)), Some(100));
        assert_eq!(percentage(10, Some(0)), None);
        assert_eq!(percentage(10, None), None);
    }

    #[test]
    fn status_has_the_format_of_the_front_end() {
        let status = |status: UpdateStatus| serde_json::to_value(status).unwrap();
        assert_eq!(
            status(UpdateStatus::Idle),
            json!({ "state": "idle" })
        );
        assert_eq!(
            status(UpdateStatus::Installing {
                version: "1.0.0".into(),
                progress: Some(3)
            }),
            json!({ "state": "installing", "version": "1.0.0", "progress": 3 })
        );
    }
}
