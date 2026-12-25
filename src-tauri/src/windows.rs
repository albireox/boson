/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: windows.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Creation of windows, their sizes, and saving and restoring their positions.

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use anyhow::{Result, bail};
use serde::Deserialize;
use serde_json::json;
use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::webview::PageLoadEvent;
use tauri::window::Monitor;
use tauri::{
    AppHandle, LogicalPosition, LogicalSize, LogicalUnit, Manager, Url, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, WindowEvent, WindowSizeConstraints,
};

use crate::chat;
use crate::fit::Fit;
use crate::scripts::{self, Scripts};
use crate::store::Store;

pub const MAIN: &str = "main";
/// All the windows, except those of the log and the scripts. Used in the configuration, so
/// do not change the existing ones. They also have to be in `capabilities/default.json`.
const WINDOWS: [&str; 25] = [
    MAIN,
    "preferences",
    "HAL",
    "alerts",
    "apogee",
    "boss",
    "bossmonitor",
    "chat",
    "collimate",
    "fiducials",
    "focus_plot",
    "FPS",
    "function_log",
    "guider",
    "interlocks",
    "lamps",
    "loop_commands",
    "mcp",
    "mirrorstatus",
    "signals",
    "slew",
    "snapshots",
    "status",
    "test_actors",
    "versions",
];
/// The windows that are only useful at one observatory, which use `ObservatoryWindow` in the
/// front-end.
const OBSERVATORY_WINDOWS: [(&str, &str); 8] = [
    ("bossmonitor", "APO"),
    ("collimate", "APO"),
    ("fiducials", "APO"),
    ("interlocks", "APO"),
    ("lamps", "LCO"),
    ("mcp", "APO"),
    ("mirrorstatus", "APO"),
    ("signals", "APO"),
];
/// Used for the windows without a minimum width or height.
const MIN_SIZE: f64 = 400.0;
const MAX_LOG_WINDOWS: usize = 100;
/// Time without changes in a window after which the user is not resizing it any more.
const SETTLE_TIME: Duration = Duration::from_millis(150);

/// Set when the application is closing. The windows that are open at that moment are
/// the ones that will be restored.
#[derive(Default)]
pub struct Quitting(pub AtomicBool);

/// The state used to adjust the height of each window.
#[derive(Default)]
pub struct Fits(Mutex<HashMap<String, WindowFit>>);

struct WindowFit {
    fit: Fit,
    /// Number of changes. Only the last one adjusts the height.
    changes: u64,
}

impl Fits {
    // Do not keep it while changing a window, since that can send an event that needs it.
    fn lock(&self) -> MutexGuard<'_, HashMap<String, WindowFit>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct WindowParams {
    width: Option<f64>,
    height: Option<f64>,
    min_width: Option<f64>,
    min_height: Option<f64>,
    max_width: Option<f64>,
    max_height: Option<f64>,
    x: Option<f64>,
    y: Option<f64>,
}

impl WindowParams {
    fn get(store: &Store, key: &str) -> Self {
        store.get_as(&format!("windows.{key}")).unwrap_or_default()
    }

    /// The limits for the size of the window. `content` is the height of its contents, if
    /// it is known, which has preference over the minimum height.
    fn constraints(&self, content: Option<f64>) -> WindowSizeConstraints {
        let max_height = min_option(self.max_height, content);
        let min_height = self.min_height.unwrap_or(MIN_SIZE);
        let unit = |value: f64| LogicalUnit::new(value).into();
        WindowSizeConstraints {
            min_width: Some(unit(self.min_width.unwrap_or(MIN_SIZE))),
            min_height: Some(unit(
                max_height.map_or(min_height, |max| min_height.min(max)),
            )),
            max_width: self.max_width.map(unit),
            max_height: max_height.map(unit),
        }
    }
}

/// The width with which a window opens. The one saved by a previous version can be out of
/// the current limits.
fn initial_width(saved: &WindowParams, defaults: &WindowParams) -> f64 {
    saved
        .width
        .or(defaults.width)
        .unwrap_or(800.0)
        .max(defaults.min_width.unwrap_or(MIN_SIZE))
        .min(defaults.max_width.unwrap_or(f64::MAX))
}

fn min_option(a: Option<f64>, b: Option<f64>) -> Option<f64> {
    match (a, b) {
        (Some(a), Some(b)) => Some(a.min(b)),
        _ => a.or(b),
    }
}

/// Opens the windows that were open the last time. There is always a main window.
pub fn restore(app: &AppHandle) -> Result<()> {
    for label in open_windows(&app.state::<Store>()) {
        if let Err(error) = open(app, &label)
            && label != MAIN
        {
            log::warn!("Failed restoring window {label}: {error:#}");
        }
    }
    open(app, MAIN)
}

pub fn exists(name: &str) -> bool {
    WINDOWS.contains(&name)
}

/// The observatory at which the window is useful, if it is only one.
pub fn observatory(name: &str) -> Option<&'static str> {
    OBSERVATORY_WINDOWS
        .iter()
        .find(|(window, _)| *window == name)
        .map(|(_, observatory)| *observatory)
}

/// The key of the default parameters of a window. The log windows share the same ones.
fn kind(label: &str) -> Option<&str> {
    match label.strip_prefix("log") {
        Some(id) if id.parse::<usize>().is_ok() => Some("log"),
        _ => exists(label).then_some(label),
    }
}

/// The size and limits of a window, or `None` if it does not exist.
fn default_params(app: &AppHandle, label: &str) -> Option<WindowParams> {
    let scripts = app.state::<Scripts>();
    if scripts.exists(label) {
        // The window explains what is wrong with the manifest.
        let size = scripts.get(label).map(|manifest| manifest.window);
        return Some(
            size.ok()
                .and_then(|size| serde_json::from_value(size).ok())
                .unwrap_or_default(),
        );
    }
    kind(label).map(|kind| WindowParams::get(&app.state::<Store>(), kind))
}

fn title(app: &AppHandle, label: &str) -> String {
    let manifest = app.state::<Scripts>().get(label);
    manifest.map_or_else(|_| label.to_string(), |manifest| manifest.name)
}

/// Whether an address is that of the application, and not of an external page.
fn is_application(url: &Url) -> bool {
    url.scheme() == "tauri" || (cfg!(dev) && url.host_str() == Some("localhost"))
}

/// Opens a window, or focuses it if it is already open. The name can be `log` to open a
/// new log window, or `log<N>` for a specific one.
pub fn open(app: &AppHandle, name: &str) -> Result<()> {
    let label = if name == "log" {
        next_log_label(app)?
    } else {
        name.to_string()
    };

    let Some(defaults) = default_params(app, &label) else {
        bail!("unknown window {name:?}");
    };

    if let Some(window) = app.get_webview_window(&label) {
        window.unminimize()?;
        window.show()?;
        window.set_focus()?;
        return Ok(());
    }

    let store = app.state::<Store>();
    let saved = WindowParams::get(&store, &label);
    let width = initial_width(&saved, &defaults);
    let height = saved
        .height
        .or(defaults.height)
        .unwrap_or(600.0)
        .min(defaults.max_height.unwrap_or(f64::MAX));

    let builder = WebviewWindowBuilder::new(app, &label, WebviewUrl::default())
        .title(title(app, &label))
        // Shown once the page loads, to avoid a flash.
        .visible(false)
        .on_page_load(|window, payload| {
            if payload.event() == PageLoadEvent::Finished && !window.is_visible().unwrap_or(false) {
                let _ = window.show();
                let _ = window.set_focus();
            }
        })
        .inner_size(width, height)
        .inner_size_constraints(defaults.constraints(None));

    #[cfg(target_os = "macos")]
    let builder = builder
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true);

    let builder = if scripts::is_script(&label) {
        builder
            // They continue running while the window is hidden.
            .background_throttling(BackgroundThrottlingPolicy::Disabled)
            .on_navigation(is_application)
    } else {
        builder
    };

    // Ignore the position if the display where the window was is not there any more.
    let builder = match (saved.x, saved.y) {
        (Some(x), Some(y)) if is_on_screen(app, x, y) => builder.position(x, y),
        _ => builder.center(),
    };

    app.state::<Fits>().lock().insert(
        label.clone(),
        WindowFit {
            // The defaults do not have a position.
            fit: Fit::new(height, saved.y.is_some()),
            changes: 0,
        },
    );

    let window = builder.build()?;
    if saves_windows(&store) {
        update_open_windows(&store, &label, true);
    }
    if label == chat::WINDOW {
        chat::set_window_open(app, true);
    }

    window.on_window_event({
        let window = window.clone();
        move |event| handle_event(&window, event)
    });

    Ok(())
}

/// Saves the open windows and their positions, regardless of the user preferences.
pub fn save_all(app: &AppHandle) {
    let store = app.state::<Store>();
    let windows = app.webview_windows();
    for window in windows.values() {
        save_geometry(window, &store);
    }

    let mut labels: Vec<_> = windows.into_keys().collect();
    if !labels.iter().any(|label| label == MAIN) {
        labels.push(MAIN.into());
    }
    labels.sort();
    store.set("windows.openWindows", json!(labels));
}

/// Sets the height needed to show all the contents of a window, which cannot be taller.
pub fn set_content_height(window: &WebviewWindow, height: f64) -> Result<()> {
    if !height.is_finite() || height <= 0.0 {
        bail!("invalid height {height}");
    }

    let is_new = window
        .state::<Fits>()
        .lock()
        .get_mut(window.label())
        .is_some_and(|state| state.fit.set_content(height));
    if is_new {
        apply_constraints(window)?;
        settle_later(window);
    }
    Ok(())
}

fn apply_constraints(window: &WebviewWindow) -> Result<()> {
    let content = window
        .state::<Fits>()
        .lock()
        .get(window.label())
        .and_then(|state| state.fit.max());
    // They are applied when leaving the full screen.
    if let (Some(_), Some(defaults)) = (
        content,
        default_params(window.app_handle(), window.label()),
    ) && !fills_screen(window)
    {
        window.set_size_constraints(defaults.constraints(content))?;
    }
    Ok(())
}

/// Adjusts the height of the window once it stops changing.
fn settle_later(window: &WebviewWindow) {
    let change = {
        let fits = window.state::<Fits>();
        let mut fits = fits.lock();
        let Some(state) = fits.get_mut(window.label()) else {
            return;
        };
        if state.fit.max().is_none() {
            return;
        }
        state.changes += 1;
        state.changes
    };

    let window = window.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(SETTLE_TIME).await;
        let handle = window.clone();
        // The size cannot change in the main thread between reading and setting it.
        let result = handle.run_on_main_thread(move || {
            if let Err(error) = settle(&window, change) {
                log::warn!("Failed resizing {}: {error:#}", window.label());
            }
        });
        if let Err(error) = result {
            log::warn!("Failed resizing a window: {error}");
        }
    });
}

fn settle(window: &WebviewWindow, change: u64) -> Result<()> {
    if fills_screen(window) || window.is_minimized()? {
        return Ok(());
    }

    let size: LogicalSize<f64> = window.inner_size()?.to_logical(window.scale_factor()?);
    let limit = available_height(window)?;
    let height = {
        let fits = window.state::<Fits>();
        let mut fits = fits.lock();
        match fits.get_mut(window.label()) {
            Some(state) if state.changes == change => state.fit.settle(size.height, limit),
            _ => return Ok(()),
        }
    };

    apply_constraints(window)?;
    if let Some(height) = height {
        window.set_size(LogicalSize::new(size.width, height))?;
    }
    // The height selected by the user may have changed.
    let store = window.state::<Store>();
    if saves_windows(&store) {
        save_geometry(window, &store);
    }
    Ok(())
}

/// Whether the system decides the size of the window.
fn fills_screen(window: &WebviewWindow) -> bool {
    // In macOS a window with its maximum size is also considered maximised.
    let is_maximized = !cfg!(target_os = "macos") && window.is_maximized().unwrap_or(false);
    is_maximized || window.is_fullscreen().unwrap_or(false)
}

/// The height of the contents with which the window reaches the bottom of the screen.
fn available_height(window: &WebviewWindow) -> Result<f64> {
    let Some(monitor) = window.current_monitor()? else {
        return Ok(f64::MAX);
    };
    let frame = window.outer_size()?.height as f64 - window.inner_size()?.height as f64;
    let top = f64::from(window.outer_position()?.y);
    Ok((work_area_bottom(&monitor) - top - frame) / window.scale_factor()?)
}

fn work_area_bottom(monitor: &Monitor) -> f64 {
    let area = monitor.work_area();
    f64::from(area.position.y) + f64::from(area.size.height)
}

fn handle_event(window: &WebviewWindow, event: &WindowEvent) {
    match event {
        WindowEvent::Resized(_) => settle_later(window),
        WindowEvent::Destroyed => {
            window.state::<Fits>().lock().remove(window.label());
            match window.label() {
                MAIN => chat::set_tab_selected(window.app_handle(), false),
                chat::WINDOW => chat::set_window_open(window.app_handle(), false),
                _ => {}
            }
        }
        WindowEvent::Focused(true) => chat::handle_focus(window.app_handle(), window.label()),
        _ => {}
    }

    let store = window.state::<Store>();
    if !saves_windows(&store) {
        return;
    }

    match event {
        WindowEvent::Resized(_) | WindowEvent::Moved(_) => save_geometry(window, &store),
        WindowEvent::Destroyed
            if window.label() != MAIN && !window.state::<Quitting>().0.load(Ordering::Relaxed) =>
        {
            update_open_windows(&store, window.label(), false);
        }
        _ => {}
    }
}

fn save_geometry(window: &WebviewWindow, store: &Store) {
    // Hidden or minimised windows can report positions that are not valid.
    if !window.is_visible().unwrap_or(false) || window.is_minimized().unwrap_or(false) {
        return;
    }

    let (Ok(scale), Ok(size), Ok(position)) = (
        window.scale_factor(),
        window.inner_size(),
        window.outer_position(),
    ) else {
        return;
    };
    let size: LogicalSize<f64> = size.to_logical(scale);
    let position: LogicalPosition<f64> = position.to_logical(scale);
    let height = window
        .state::<Fits>()
        .lock()
        .get(window.label())
        .map_or(size.height, |state| {
            state.fit.height_to_save(size.height)
        });

    store.set(
        &format!("windows.{}", window.label()),
        json!({
            "width": size.width,
            "height": height,
            "x": position.x,
            "y": position.y,
        }),
    );
}

fn saves_windows(store: &Store) -> bool {
    let is_set = |key| store.get_as::<bool>(key).unwrap_or(false);
    is_set("interface.saveWindows") && !is_set("interface.saveOnlyOnRequest")
}

fn open_windows(store: &Store) -> Vec<String> {
    store.get_as("windows.openWindows").unwrap_or_default()
}

fn update_open_windows(store: &Store, label: &str, is_open: bool) {
    let mut labels = open_windows(store);
    labels.retain(|other| other != label);
    if is_open {
        labels.push(label.to_string());
    }
    store.set("windows.openWindows", json!(labels));
}

fn next_log_label(app: &AppHandle) -> Result<String> {
    for id in 1..=MAX_LOG_WINDOWS {
        let label = format!("log{id}");
        if app.get_webview_window(&label).is_none() {
            return Ok(label);
        }
    }
    bail!("too many log windows")
}

/// Whether there is a display that includes a point near the top of the window.
fn is_on_screen(app: &AppHandle, x: f64, y: f64) -> bool {
    const MARGIN: f64 = 50.0;

    app.available_monitors()
        .unwrap_or_default()
        .iter()
        .any(|monitor| {
            let scale = monitor.scale_factor();
            let origin: LogicalPosition<f64> = monitor.position().to_logical(scale);
            let size: LogicalSize<f64> = monitor.size().to_logical(scale);
            (origin.x..origin.x + size.width).contains(&(x + MARGIN))
                && (origin.y..origin.y + size.height).contains(&(y + MARGIN / 2.0))
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_sizes_are_within_the_limits() {
        let dir = tempfile::tempdir().unwrap();
        let store = Store::load(&dir.path().join("config.json"));
        for name in WINDOWS.into_iter().chain(["log"]) {
            let params = WindowParams::get(&store, name);
            let (width, height) = (params.width.unwrap(), params.height.unwrap());
            assert!(params.min_width.unwrap() <= width, "{name}");
            assert!(params.min_height.unwrap() <= height, "{name}");
            assert!(
                params.max_width.unwrap_or(width) >= width,
                "{name}"
            );
            assert!(
                params.max_height.unwrap_or(height) >= height,
                "{name}"
            );
        }
    }

    #[test]
    fn all_the_windows_have_permissions() {
        let capability: serde_json::Value =
            serde_json::from_str(include_str!("../capabilities/default.json")).unwrap();
        let labels: Vec<String> = serde_json::from_value(capability["windows"].clone()).unwrap();
        for name in WINDOWS.into_iter().chain(["log*"]) {
            assert!(labels.iter().any(|label| label == name), "{name}");
        }
        // Those of the scripts have their own.
        assert!(
            labels
                .iter()
                .all(|label| label == "log*" || !label.contains(['*', '?', '[', '{']))
        );
    }

    #[test]
    fn windows_for_one_observatory_exist() {
        for (name, _) in OBSERVATORY_WINDOWS {
            assert!(exists(name), "{name}");
        }
        assert_eq!(observatory("mcp"), Some("APO"));
        assert_eq!(observatory("lamps"), Some("LCO"));
        assert_eq!(observatory(MAIN), None);
    }

    #[test]
    fn saved_width_is_adjusted_to_the_limits() {
        let defaults = WindowParams {
            width: Some(700.0),
            min_width: Some(600.0),
            max_width: Some(800.0),
            ..Default::default()
        };
        for (saved, expected) in [
            (None, 700.0),
            (Some(400.0), 600.0),
            (Some(650.0), 650.0),
            (Some(900.0), 800.0),
        ] {
            let saved = WindowParams {
                width: saved,
                ..Default::default()
            };
            assert_eq!(initial_width(&saved, &defaults), expected);
        }
    }
}
