/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: windows.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Creation of windows, and saving and restoring their positions.

use std::sync::atomic::{AtomicBool, Ordering};

use anyhow::{Result, bail};
use serde::Deserialize;
use serde_json::json;
use tauri::webview::PageLoadEvent;
use tauri::{
    AppHandle, LogicalPosition, LogicalSize, Manager, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, WindowEvent,
};

use crate::store::Store;

const MAIN: &str = "main";
/// All the windows, except those of the log. Used in the configuration, so do not change
/// the existing ones.
const WINDOWS: [&str; 14] = [
    MAIN,
    "preferences",
    "HAL",
    "alerts",
    "apogee",
    "boss",
    "bossmonitor",
    "chat",
    "collimate",
    "focus_plot",
    "guider",
    "mirrorstatus",
    "snapshots",
    "status",
];
const MAX_LOG_WINDOWS: usize = 100;

/// Set when the application is closing. The windows that are open at that moment are
/// the ones that will be restored.
#[derive(Default)]
pub struct Quitting(pub AtomicBool);

#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct WindowParams {
    width: Option<f64>,
    height: Option<f64>,
    min_width: Option<f64>,
    min_height: Option<f64>,
    x: Option<f64>,
    y: Option<f64>,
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

/// Opens a window, or focuses it if it is already open. The name can be `log` to open a
/// new log window, or `log<N>` for a specific one.
pub fn open(app: &AppHandle, name: &str) -> Result<()> {
    let label = if name == "log" {
        next_log_label(app)?
    } else {
        name.to_string()
    };

    // Log windows share the same defaults.
    let kind = match label.strip_prefix("log") {
        Some(id) if id.parse::<usize>().is_ok() => "log",
        _ if exists(name) => name,
        _ => bail!("unknown window {name:?}"),
    };

    if let Some(window) = app.get_webview_window(&label) {
        window.unminimize()?;
        window.show()?;
        window.set_focus()?;
        return Ok(());
    }

    let store = app.state::<Store>();
    let params = |key: &str| {
        store
            .get_as::<WindowParams>(&format!("windows.{key}"))
            .unwrap_or_default()
    };
    let defaults = params(kind);
    let saved = params(&label);

    let builder = WebviewWindowBuilder::new(app, &label, WebviewUrl::default())
        .title(&label)
        // Shown once the page loads, to avoid a flash.
        .visible(false)
        .on_page_load(|window, payload| {
            if payload.event() == PageLoadEvent::Finished && !window.is_visible().unwrap_or(false) {
                let _ = window.show();
                let _ = window.set_focus();
            }
        })
        .inner_size(
            saved.width.or(defaults.width).unwrap_or(800.0),
            saved.height.or(defaults.height).unwrap_or(600.0),
        )
        .min_inner_size(
            defaults.min_width.unwrap_or(400.0),
            defaults.min_height.unwrap_or(400.0),
        );

    #[cfg(target_os = "macos")]
    let builder = builder
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true);

    // Ignore the position if the display where the window was is not there any more.
    let builder = match (saved.x, saved.y) {
        (Some(x), Some(y)) if is_on_screen(app, x, y) => builder.position(x, y),
        _ => builder.center(),
    };

    let window = builder.build()?;
    if saves_windows(&store) {
        update_open_windows(&store, &label, true);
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

fn handle_event(window: &WebviewWindow, event: &WindowEvent) {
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

    store.set(
        &format!("windows.{}", window.label()),
        json!({
            "width": size.width,
            "height": size.height,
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
