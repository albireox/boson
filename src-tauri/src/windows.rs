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
    AppHandle, LogicalPosition, LogicalSize, LogicalUnit, Manager, PhysicalPosition, Url,
    WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent, WindowSizeConstraints,
};

use crate::arrange::{self, Limits, Size};
use crate::chat;
use crate::fit::Fit;
use crate::scripts::{self, Scripts};
use crate::store::Store;

pub const MAIN: &str = "main";
/// All the windows, except those of the log and the scripts. Used in the configuration, so
/// do not change the existing ones. They also have to be in `capabilities/default.json`.
const WINDOWS: [&str; 39] = [
    MAIN,
    "preferences",
    "HAL",
    "alerts",
    "altitude_calculator",
    "angle_converter",
    "apogee",
    "apogee_dark",
    "axis_error",
    "boss",
    "boss_calibrations",
    "bossmonitor",
    "chat",
    "collimate",
    "configuration",
    "ephemeris",
    "fiducials",
    "focus_plot",
    "FPS",
    "function_log",
    "fvc",
    "gfa_focus_sweep",
    "guide_monitor",
    "guider",
    "interlocks",
    "keywords",
    "lamps",
    "loop_commands",
    "mcp",
    "mirrorstatus",
    "signals",
    "slew",
    "snapshots",
    "startup_status",
    "status",
    "telescope_controls",
    "test_actors",
    "versions",
    "weather",
];
/// The windows that are only useful at one observatory, which use `ObservatoryWindow` in the
/// front-end.
const OBSERVATORY_WINDOWS: [(&str, &str); 12] = [
    ("boss_calibrations", "APO"),
    ("bossmonitor", "APO"),
    ("collimate", "APO"),
    ("fiducials", "APO"),
    ("interlocks", "APO"),
    ("lamps", "LCO"),
    ("mcp", "APO"),
    ("mirrorstatus", "APO"),
    ("signals", "APO"),
    ("startup_status", "APO"),
    ("telescope_controls", "APO"),
    ("weather", "APO"),
];
/// The windows that need a version of an actor, with the keyword that has it and the first
/// version that is valid. The windows also check it, so change it in both places.
const VERSION_WINDOWS: [(&str, &str, Version); 1] =
    [("configuration", "jaeger.version", [2, 1, 0])];
/// Previous versions that are also valid, for testing, with their keyword.
const TEST_VERSIONS: [(&str, &str); 2] =
    [("jaeger.version", "2.0.1a1"), ("jaeger.version", "2.0.2a1")];

/// The windows that continue running while they are hidden, as those of the external scripts.
const RUNNING_WINDOWS: [&str; 1] = ["gfa_focus_sweep"];

/// Major, minor, and patch.
type Version = [u32; 3];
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
    /// Whether the window can be moved up in the next adjustment, to have more space.
    can_move: bool,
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
    /// Whether the height is always that of the contents, and the user cannot change it.
    fixed_height: bool,
    x: Option<f64>,
    y: Option<f64>,
}

impl WindowParams {
    fn get(store: &Store, key: &str) -> Self {
        store.get_as(&format!("windows.{key}")).unwrap_or_default()
    }

    /// The limits for the size of the window. `content` is the height of its contents, if
    /// it is known, which has preference over the minimum height. With `is_locked` it is the
    /// only one possible.
    fn constraints(&self, content: Option<f64>, is_locked: bool) -> WindowSizeConstraints {
        let max_height = min_option(self.max_height, content);
        let min_height = self.min_height.unwrap_or(MIN_SIZE);
        let unit = |value: f64| LogicalUnit::new(value).into();
        WindowSizeConstraints {
            min_width: Some(unit(self.min_width.unwrap_or(MIN_SIZE))),
            min_height: Some(unit(max_height.map_or(min_height, |max| {
                if is_locked { max } else { min_height.min(max) }
            }))),
            max_width: self.max_width.map(unit),
            max_height: max_height.map(unit),
        }
    }
}

impl WindowParams {
    /// The sizes that the window can have when arranging all of them, including its frame.
    /// The preferred one is the default, and not the current one, so that the result does not
    /// depend on the previous arrangements.
    fn limits(&self, content: Option<f64>, current_height: f64, frame: Size) -> Limits {
        let max_height = min_option(self.max_height, content).unwrap_or(f64::INFINITY);
        let (min_height, height, max_height) = if self.fixed_height {
            let height = content.unwrap_or(current_height);
            (height, height, height)
        } else {
            let min_height = self.min_height.unwrap_or(MIN_SIZE).min(max_height);
            let height = self.height.unwrap_or(600.0);
            (
                min_height,
                height.clamp(min_height, max_height),
                max_height,
            )
        };
        let size = |width: f64, height: f64| Size {
            width: width + frame.width,
            height: height + frame.height,
        };
        Limits {
            min: size(self.min_width.unwrap_or(MIN_SIZE), min_height),
            preferred: size(initial_width(self, self), height),
            max: size(
                self.max_width.unwrap_or(f64::INFINITY),
                max_height,
            ),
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

/// Whether the user may have selected the saved height. The defaults do not have a position,
/// and a height under the minimum is that of the contents, or from a previous version.
fn is_user_height(saved: &WindowParams, defaults: &WindowParams) -> bool {
    let min_height = defaults.min_height.unwrap_or(MIN_SIZE);
    saved.y.is_some() && saved.height.is_some_and(|height| height >= min_height)
}

/// The height and position of a new window so that it is not taller than the screen, since
/// then its bottom could not be reached to make it shorter.
fn fit_in_screen(
    height: f64,
    position: Option<(f64, f64)>,
    top: f64,
    bottom: f64,
) -> (f64, Option<(f64, f64)>) {
    let available = bottom - top;
    if available <= 0.0 || height <= available {
        return (height, position);
    }
    (available, position.map(|(x, _)| (x, top)))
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

#[cfg(test)]
pub fn names() -> &'static [&'static str] {
    &WINDOWS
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

/// The keywords with the versions that some windows need.
pub fn version_keywords() -> impl Iterator<Item = &'static str> {
    VERSION_WINDOWS.iter().map(|(_, keyword, _)| *keyword)
}

/// Whether the actor that the window uses has the version that it needs, if any. It does
/// not if the version is not known. `get_version` returns the value of a keyword.
pub fn has_version(name: &str, get_version: impl Fn(&str) -> Option<String>) -> bool {
    VERSION_WINDOWS
        .iter()
        .filter(|(window, ..)| *window == name)
        .all(|(_, keyword, minimum)| {
            get_version(keyword).is_some_and(|version| {
                TEST_VERSIONS.contains(&(*keyword, version.trim()))
                    || parse_version(&version).is_some_and(|version| version >= *minimum)
            })
        })
}

/// Reads a version of a Python package. The suffix of the pre-releases is ignored, so
/// `2.1.0a1` is the same as `2.1.0`. The front-end does the same in `version.ts`.
fn parse_version(text: &str) -> Option<Version> {
    let mut version = Version::default();
    for (index, part) in text.trim().split('.').take(version.len()).enumerate() {
        let digits = part.len() - part.trim_start_matches(|c: char| c.is_ascii_digit()).len();
        match part[..digits].parse() {
            Ok(number) => version[index] = number,
            Err(_) if index == 0 => return None,
            Err(_) => break,
        }
        if digits < part.len() {
            break;
        }
    }
    Some(version)
}

/// The key of the default parameters of a window. The log windows share the same ones.
fn kind(label: &str) -> Option<&str> {
    match label.strip_prefix("log") {
        Some(id) if id.parse::<usize>().is_ok() => Some("log"),
        _ => exists(label).then_some(label),
    }
}

pub fn is_log(label: &str) -> bool {
    kind(label) == Some("log")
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

/// The name that the user has given to a log window.
fn log_name(store: &Store, label: &str) -> Option<String> {
    let id: usize = label.strip_prefix("log")?.parse().ok()?;
    let name = store.get(&format!("log.names.{id}"))?;
    name.as_str().map(String::from)
}

/// Changes the titles of the log windows after a change in the configuration. An empty key
/// means all of it. They are only visible in Linux, and in the lists of windows.
pub fn update_titles(app: &AppHandle, key: &str) {
    if !key.is_empty() && !key.starts_with("log.names") {
        return;
    }
    for (label, window) in app.webview_windows() {
        if is_log(&label)
            && let Err(error) = window.set_title(&title(app, &label))
        {
            log::error!("Failed changing the title of {label}: {error}");
        }
    }
}

fn title(app: &AppHandle, label: &str) -> String {
    if let Some(name) = log_name(&app.state::<Store>(), label) {
        return name;
    }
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

    // Ignore the position if the display where the window was is not there any more.
    let saved_position = saved.x.zip(saved.y);
    let saved_monitor = saved_position.and_then(|(x, y)| monitor_at(app, x, y));
    let position = saved_position.filter(|_| saved_monitor.is_some());
    let monitor = saved_monitor.or_else(|| app.primary_monitor().ok().flatten());
    let (height, position) = match monitor {
        Some(monitor) => {
            let scale = monitor.scale_factor();
            let top = f64::from(monitor.work_area().position.y) / scale;
            let bottom = work_area_bottom(&monitor) / scale;
            fit_in_screen(height, position, top, bottom)
        }
        None => (height, position),
    };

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
        .inner_size_constraints(defaults.constraints(None, false));

    #[cfg(target_os = "macos")]
    let builder = builder
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true);

    let is_script = scripts::is_script(&label);
    let builder = if is_script || RUNNING_WINDOWS.contains(&label.as_str()) {
        builder.background_throttling(BackgroundThrottlingPolicy::Disabled)
    } else {
        builder
    };
    let builder = if is_script {
        builder.on_navigation(is_application)
    } else {
        builder
    };

    let builder = match position {
        Some((x, y)) => builder.position(x, y),
        None => builder.center(),
    };

    app.state::<Fits>().lock().insert(
        label.clone(),
        WindowFit {
            fit: if defaults.fixed_height {
                Fit::fixed(height)
            } else {
                Fit::new(height, is_user_height(&saved, &defaults))
            },
            changes: 0,
            can_move: false,
        },
    );

    let window = builder.build()?;
    #[cfg(target_os = "linux")]
    if let Err(error) = crate::menu::set_up_bar(&window) {
        log::error!("Failed setting up the menu of {label}: {error}");
    }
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

/// Arranges the windows to use as much of the screen as possible without overlapping. They
/// only change their sizes if the user has allowed it. With several screens each window stays
/// in its own.
pub fn arrange_all(app: &AppHandle) -> Result<()> {
    let can_resize = app
        .state::<Store>()
        .get_as("interface.resizeOnArrange")
        .unwrap_or(false);
    let mut windows: Vec<_> = app.webview_windows().into_values().collect();
    // The main window goes first, and the order of the others has to be always the same.
    windows.sort_by_key(|window| (window.label() != MAIN, window.label().to_string()));

    let mut screens: Vec<(Monitor, Vec<WebviewWindow>)> = Vec::new();
    for window in windows {
        if !window.is_visible()? || window.is_minimized()? || window.is_fullscreen()? {
            continue;
        }
        // It cannot be moved without changing its size.
        if !can_resize && fills_screen(&window) {
            continue;
        }
        let monitor = match window.current_monitor()? {
            Some(monitor) => Some(monitor),
            None => app.primary_monitor()?,
        };
        let Some(monitor) = monitor else {
            continue;
        };
        let screen = screens
            .iter_mut()
            .find(|(other, _)| other.position() == monitor.position());
        match screen {
            Some((_, windows)) => windows.push(window),
            None => screens.push((monitor, vec![window])),
        }
    }

    for (monitor, windows) in screens {
        arrange_screen(&monitor, &windows, can_resize)?;
    }
    Ok(())
}

fn arrange_screen(monitor: &Monitor, windows: &[WebviewWindow], can_resize: bool) -> Result<()> {
    let scale = monitor.scale_factor();
    let area = monitor.work_area();
    let origin: LogicalPosition<f64> = area.position.to_logical(scale);
    let size: LogicalSize<f64> = area.size.to_logical(scale);
    let screen = Size {
        width: size.width,
        height: size.height,
    };

    let mut limits = Vec::new();
    let mut frames = Vec::new();
    for window in windows {
        let scale = window.scale_factor()?;
        let inner: LogicalSize<f64> = window.inner_size()?.to_logical(scale);
        let outer: LogicalSize<f64> = window.outer_size()?.to_logical(scale);
        if !can_resize {
            limits.push(Limits::fixed(Size {
                width: outer.width,
                height: outer.height,
            }));
            frames.push(None);
            continue;
        }
        let frame = Size {
            width: (outer.width - inner.width).max(0.0),
            height: (outer.height - inner.height).max(0.0),
        };
        let content = window
            .state::<Fits>()
            .lock()
            .get(window.label())
            .and_then(|state| state.fit.max());
        let params = default_params(window.app_handle(), window.label()).unwrap_or_default();
        limits.push(params.limits(content, inner.height, frame));
        frames.push(Some(frame));
    }

    let has_main = windows.first().is_some_and(|window| window.label() == MAIN);
    let rects = arrange::arrange(&limits, screen, has_main);
    for ((window, rect), frame) in windows.iter().zip(rects).zip(frames) {
        // Only if the window can be resized.
        if let Some(frame) = frame {
            let height = rect.height - frame.height;
            if let Some(state) = window.state::<Fits>().lock().get_mut(window.label()) {
                state.fit.select(height);
            }
            // Otherwise the window manager can ignore the changes.
            if !cfg!(target_os = "macos") && window.is_maximized()? {
                window.unmaximize()?;
            }
            window.set_size(LogicalSize::new(rect.width - frame.width, height))?;
        }
        // The last one, since changing the size can move the window.
        window.set_position(LogicalPosition::new(
            origin.x + rect.x,
            origin.y + rect.y,
        ))?;
    }
    Ok(())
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

/// Shows all the contents of a window, even if the user had selected another height, and
/// moves it up if there is not enough space below. For when the user opens a section.
pub fn show_all_contents(window: &WebviewWindow) {
    if let Some(state) = window.state::<Fits>().lock().get_mut(window.label()) {
        state.fit.show_all();
        state.can_move = true;
    }
    // The height of the contents can change before or after this.
    settle_later(window);
}

fn apply_constraints(window: &WebviewWindow) -> Result<()> {
    let (content, is_locked) = window
        .state::<Fits>()
        .lock()
        .get(window.label())
        .map_or((None, false), |state| {
            (state.fit.max(), state.fit.is_locked())
        });
    // They are applied when leaving the full screen.
    if let (Some(_), Some(defaults)) = (
        content,
        default_params(window.app_handle(), window.label()),
    ) && !fills_screen(window)
    {
        window.set_size_constraints(defaults.constraints(content, is_locked))?;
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
    let space = VerticalSpace::get(window)?;
    let (height, can_move) = {
        let fits = window.state::<Fits>();
        let mut fits = fits.lock();
        match fits.get_mut(window.label()) {
            Some(state) if state.changes == change => {
                let can_move = std::mem::take(&mut state.can_move);
                let limit = space
                    .as_ref()
                    .map_or(f64::MAX, |space| space.limit(can_move));
                (state.fit.settle(size.height, limit), can_move)
            }
            _ => return Ok(()),
        }
    };

    apply_constraints(window)?;
    if let Some(height) = height {
        if can_move && let Some(top) = space.and_then(|space| space.new_top(height)) {
            let left = window.outer_position()?.x;
            window.set_position(PhysicalPosition::new(left, top.round() as i32))?;
        }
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

/// Where a window is in the screen, in physical pixels.
struct VerticalSpace {
    top: f64,
    /// The height of the window without its contents.
    frame: f64,
    area_top: f64,
    area_bottom: f64,
    scale: f64,
}

impl VerticalSpace {
    fn get(window: &WebviewWindow) -> Result<Option<Self>> {
        let Some(monitor) = window.current_monitor()? else {
            return Ok(None);
        };
        Ok(Some(Self {
            top: window.outer_position()?.y.into(),
            frame: window.outer_size()?.height as f64 - window.inner_size()?.height as f64,
            area_top: monitor.work_area().position.y.into(),
            area_bottom: work_area_bottom(&monitor),
            scale: window.scale_factor()?,
        }))
    }

    /// The maximum height of the contents, in logical pixels, without going out of the
    /// bottom of the screen.
    fn limit(&self, can_move: bool) -> f64 {
        let top = if can_move {
            self.top.min(self.area_top)
        } else {
            self.top
        };
        (self.area_bottom - top - self.frame) / self.scale
    }

    /// The position in which contents of this height fit, if the window has to move.
    fn new_top(&self, height: f64) -> Option<f64> {
        let top = self.area_bottom - self.frame - height * self.scale;
        (top < self.top).then(|| top.max(self.area_top.min(self.top)))
    }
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

/// The display that includes a point near the top of the window, if there is one.
fn monitor_at(app: &AppHandle, x: f64, y: f64) -> Option<Monitor> {
    const MARGIN: f64 = 50.0;

    app.available_monitors()
        .unwrap_or_default()
        .into_iter()
        .find(|monitor| {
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
    fn log_windows_can_have_a_name() {
        let dir = tempfile::tempdir().unwrap();
        let store = Store::load(&dir.path().join("config.json"));
        assert_eq!(log_name(&store, "log1"), None);
        store.set("log.names.1", json!("Night"));
        assert_eq!(log_name(&store, "log1").as_deref(), Some("Night"));
        assert_eq!(log_name(&store, "log2"), None);
        assert_eq!(log_name(&store, "HAL"), None);
        store.delete("log.names.1");
        assert_eq!(log_name(&store, "log1"), None);
    }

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
    fn some_windows_need_a_version() {
        for (name, keyword, _) in VERSION_WINDOWS {
            assert!(exists(name), "{name}");
            assert!(keyword.contains('.'), "{keyword}");
        }
        let is_valid = |version: Option<&str>| {
            has_version("configuration", |keyword| {
                assert_eq!(keyword, "jaeger.version");
                version.map(String::from)
            })
        };
        for version in [
            "2.1.0",
            "2.1",
            "2.1.0a1",
            "2.1.0.dev1",
            "2.10.0",
            "3.0.0",
            "2.0.1a1",
            "2.0.2a1",
        ] {
            assert!(is_valid(Some(version)), "{version}");
        }
        for version in [
            "2.0.1", "2.0.1a2", "2.0.2", "2.0.99", "1.9.1", "2", "", "unknown",
        ] {
            assert!(!is_valid(Some(version)), "{version}");
        }
        assert!(!is_valid(None));
        assert!(has_version("FPS", |_| None));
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
    fn moves_up_only_if_needed() {
        let space = VerticalSpace {
            top: 1000.0,
            frame: 40.0,
            area_top: 50.0,
            area_bottom: 2050.0,
            scale: 2.0,
        };
        assert_eq!(space.limit(false), 505.0);
        assert_eq!(space.limit(true), 980.0);
        assert_eq!(space.new_top(500.0), None);
        assert_eq!(space.new_top(605.0), Some(800.0));
        assert_eq!(space.new_top(980.0), Some(50.0));
        // It never hides the title.
        assert_eq!(space.new_top(1500.0), Some(50.0));
    }

    #[test]
    fn heights_under_the_minimum_are_not_from_the_user() {
        let defaults = WindowParams {
            min_height: Some(720.0),
            ..Default::default()
        };
        for (height, y, expected) in [
            (Some(800.0), Some(10.0), true),
            (Some(720.0), Some(10.0), true),
            (Some(600.0), Some(10.0), false),
            (Some(800.0), None, false),
            (None, Some(10.0), false),
        ] {
            let saved = WindowParams {
                height,
                y,
                ..Default::default()
            };
            assert_eq!(is_user_height(&saved, &defaults), expected);
        }
    }

    #[test]
    fn the_height_of_a_window_with_a_fixed_size_is_that_of_its_contents() {
        let params = WindowParams {
            min_height: Some(720.0),
            ..Default::default()
        };
        let constraints = params.constraints(Some(711.0), false);
        assert_eq!(constraints.min_height, constraints.max_height);
        assert_eq!(
            constraints.max_height,
            Some(LogicalUnit::new(711.0).into())
        );

        // Also if they are taller than the minimum, once the window shows all of them.
        let constraints = params.constraints(Some(900.0), false);
        assert_ne!(constraints.min_height, constraints.max_height);
        let constraints = params.constraints(Some(900.0), true);
        assert_eq!(constraints.min_height, constraints.max_height);
    }

    #[test]
    fn limits_to_arrange_the_windows() {
        let frame = Size {
            width: 2.0,
            height: 30.0,
        };
        let size = |width, height| Size { width, height };
        let mut params = WindowParams {
            width: Some(800.0),
            height: Some(700.0),
            min_width: Some(500.0),
            min_height: Some(400.0),
            ..Default::default()
        };
        let limits = params.limits(None, 650.0, frame);
        assert_eq!(limits.min, size(502.0, 430.0));
        assert_eq!(limits.preferred, size(802.0, 730.0));
        assert_eq!(limits.max, size(f64::INFINITY, f64::INFINITY));

        // They are never taller than their contents, which can be under the minimum.
        let limits = params.limits(Some(600.0), 600.0, frame);
        assert_eq!(limits.preferred.height, 630.0);
        assert_eq!(limits.max.height, 630.0);
        let limits = params.limits(Some(300.0), 300.0, frame);
        assert_eq!(limits.min.height, 330.0);
        assert_eq!(limits.max.height, 330.0);

        params.fixed_height = true;
        for (content, expected) in [(Some(900.0), 930.0), (None, 680.0)] {
            let limits = params.limits(content, 650.0, frame);
            assert_eq!(limits.min.height, expected);
            assert_eq!(limits.preferred.height, expected);
            assert_eq!(limits.max.height, expected);
        }
    }

    #[test]
    fn new_windows_are_not_taller_than_the_screen() {
        let position = Some((375.0, 49.0));
        assert_eq!(
            fit_in_screen(1120.0, position, 33.0, 982.0),
            (949.0, Some((375.0, 33.0)))
        );
        assert_eq!(
            fit_in_screen(1120.0, None, 33.0, 982.0),
            (949.0, None)
        );
        // It does not move if it is only partly out of the screen.
        let position = Some((375.0, 600.0));
        assert_eq!(
            fit_in_screen(700.0, position, 33.0, 982.0),
            (700.0, position)
        );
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
