/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: updates.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Updates of the application, which are in the GitHub releases. boson looks for them by
//! itself, but only downloads and installs one when the user asks for it.
//!
//! In the stable channel the update is the last release that is not a pre-release, which has
//! a fixed address. The beta channel also includes the beta versions, so it has to look for
//! the newest one in the list of releases.

use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use anyhow::{Context, Result, bail};
use reqwest::StatusCode;
use reqwest::header::{ACCEPT, USER_AGENT};
use semver::Version;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, Url};
use tauri_plugin_updater::{Error, Update, UpdaterExt};

use crate::store::Store;
use crate::{UPDATE_STATUS_EVENT, commands, files};

/// Whether boson looks for updates by itself.
const AUTOMATIC_KEY: &str = "updates.automatic";
const CHANNEL_KEY: &str = "updates.channel";
/// The last releases. It does not include the drafts.
const RELEASES_URL: &str = "https://api.github.com/repos/albireox/boson/releases?per_page=100";
/// The file of a release with the addresses and signatures of its packages.
const UPDATES_FILE: &str = "latest.json";
const CHECK_INTERVAL: Duration = Duration::from_secs(3600);
/// Maximum time to find out if there is an update, but not to download it.
const CHECK_TIMEOUT: Duration = Duration::from_secs(30);

/// Which versions are offered.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Channel {
    #[default]
    Stable,
    /// The beta versions, and also the stable ones if they are newer.
    Beta,
}

/// A release, as described by GitHub.
#[derive(Deserialize)]
struct Release {
    tag_name: String,
    draft: bool,
    assets: Vec<Asset>,
}

#[derive(Deserialize)]
struct Asset {
    name: String,
    browser_download_url: Url,
}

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
    /// The channel of the last check.
    channel: Option<Channel>,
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
            if is_automatic(&app) {
                check(&app, false).await;
            }
            tokio::time::sleep(CHECK_INTERVAL).await;
        }
    });
}

fn is_automatic(app: &AppHandle) -> bool {
    let store = app.state::<Store>();
    store.get_as(AUTOMATIC_KEY).unwrap_or(true)
}

fn get_channel(app: &AppHandle) -> Channel {
    let store = app.state::<Store>();
    store.get_as(CHANNEL_KEY).unwrap_or_default()
}

/// Forgets the update that was found if the user has changed to a different channel, and
/// looks for another one. Call it when the configuration changes.
pub fn update_channel(app: &AppHandle) {
    let Some(updates) = app.try_state::<Updates>() else {
        return;
    };
    {
        let mut state = updates.lock();
        let channel = Some(get_channel(app));
        if state.channel.is_none() || state.channel == channel {
            return;
        }
        // The check that is running takes the change into account.
        if matches!(
            state.status,
            UpdateStatus::Checking | UpdateStatus::Installing { .. }
        ) {
            return;
        }
        *state = State {
            channel,
            ..State::default()
        };
    }
    emit_status(app);

    if is_automatic(app) && !tauri::is_dev() {
        let app = app.clone();
        tauri::async_runtime::spawn(async move { check(&app, false).await });
    }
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

    let result = loop {
        let channel = get_channel(app);
        updates.lock().channel = Some(channel);
        let result = find_update(app, channel).await;
        // The user may have changed it in the meantime.
        if get_channel(app) == channel {
            break result;
        }
    };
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

async fn find_update(app: &AppHandle, channel: Channel) -> Result<Option<Update>> {
    let mut builder = app.updater_builder().timeout(CHECK_TIMEOUT);
    if channel == Channel::Beta {
        let releases = get_releases().await?;
        let url = find_beta(&releases).context("there are no releases with updates")?;
        builder = builder.endpoints(vec![url.clone()])?;
    }
    builder.build()?.check().await.map_err(|error| match error {
        // Also when the last release does not have the file with the updates.
        Error::ReleaseNotFound => anyhow::anyhow!("the list of updates is not available"),
        error => error.into(),
    })
}

async fn get_releases() -> Result<Vec<Release>> {
    let response = files::client(CHECK_TIMEOUT)?
        .get(RELEASES_URL)
        // GitHub rejects the requests without it.
        .header(USER_AGENT, "boson")
        .header(ACCEPT, "application/vnd.github+json")
        .send()
        .await
        .context("failed to get the list of releases")?;
    match response.status() {
        status if status.is_success() => {}
        // There is a limit for each address, which can be shared with other computers.
        StatusCode::FORBIDDEN | StatusCode::TOO_MANY_REQUESTS => {
            bail!("GitHub does not accept more requests for now, try again later")
        }
        status => bail!("failed to get the list of releases: {status}"),
    }
    let data = response.bytes().await?;
    serde_json::from_slice(&data).context("the list of releases is not valid")
}

/// The address of the file with the updates of the newest version in the beta channel.
fn find_beta(releases: &[Release]) -> Option<&Url> {
    releases
        .iter()
        .filter(|release| !release.draft)
        .filter_map(|release| {
            let tag = &release.tag_name;
            let version = Version::parse(tag.strip_prefix('v').unwrap_or(tag)).ok()?;
            // The releases that used Electron do not have it.
            let file = release
                .assets
                .iter()
                .find(|file| file.name == UPDATES_FILE)?;
            is_in_beta_channel(&version).then_some((version, &file.browser_download_url))
        })
        .max_by(|(a, _), (b, _)| a.cmp(b))
        .map(|(_, url)| url)
}

/// Whether it is a stable version or a `beta.X`, but not, for example, an `alpha.X`.
fn is_in_beta_channel(version: &Version) -> bool {
    let number = version.pre.strip_prefix("beta.");
    version.pre.is_empty() || number.is_some_and(|number| number.parse::<u64>().is_ok())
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

    fn release(tag: &str) -> serde_json::Value {
        let assets = ["boson.dmg", UPDATES_FILE].map(|name| {
            let url = format!("https://github.com/albireox/boson/releases/download/{tag}/{name}");
            json!({ "name": name, "browser_download_url": url })
        });
        json!({
            "tag_name": tag,
            "draft": false,
            "prerelease": tag.contains('-'),
            "assets": assets,
        })
    }

    /// The tag of the release that would be used.
    fn find_tag(releases: &[serde_json::Value]) -> Option<String> {
        let releases: Vec<Release> = serde_json::from_value(json!(releases)).unwrap();
        let url = find_beta(&releases)?;
        let mut parts = url.path_segments().unwrap().rev();
        assert_eq!(parts.next(), Some(UPDATES_FILE));
        parts.next().map(String::from)
    }

    #[test]
    fn beta_channel_uses_the_newest_version() {
        let find =
            |tags: &[&str]| find_tag(&tags.iter().map(|tag| release(tag)).collect::<Vec<_>>());
        assert_eq!(find(&[]), None);
        // By version, and not by date or as a text.
        assert_eq!(
            find(&["v0.8.0-beta.2", "v0.8.0-beta.10", "v0.7.1"]).unwrap(),
            "v0.8.0-beta.10"
        );
        assert_eq!(
            find(&["v0.8.0-beta.2", "v0.8.0", "v0.8.0-beta.1"]).unwrap(),
            "v0.8.0"
        );
        assert_eq!(
            find(&["v0.9.0-beta.1", "v0.8.0"]).unwrap(),
            "v0.9.0-beta.1"
        );
        // Only the beta versions.
        assert_eq!(
            find(&[
                "v0.9.0-alpha.1",
                "v0.9.0-rc.1",
                "v0.9.0-beta",
                "nightly",
                "v0.8.0"
            ])
            .unwrap(),
            "v0.8.0"
        );
    }

    #[test]
    fn beta_channel_ignores_releases_without_updates() {
        let mut draft = release("v0.9.0-beta.2");
        draft["draft"] = json!(true);
        let mut electron = release("v0.9.0-beta.1");
        electron["assets"].as_array_mut().unwrap().pop();
        assert_eq!(find_tag(&[draft.clone(), electron.clone()]), None);
        assert_eq!(
            find_tag(&[draft, electron, release("v0.8.0-beta.1")]).unwrap(),
            "v0.8.0-beta.1"
        );
    }

    #[test]
    fn reads_the_channel() {
        let channel = |value| serde_json::from_value::<Channel>(json!(value)).ok();
        assert_eq!(channel("stable"), Some(Channel::Stable));
        assert_eq!(channel("beta"), Some(Channel::Beta));
        assert_eq!(channel("other"), None);
        let defaults: serde_json::Value =
            serde_json::from_str(include_str!("defaults.json")).unwrap();
        assert_eq!(defaults["updates"]["channel"], json!("stable"));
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
