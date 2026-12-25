/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: menu.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The application menu.

use serde_json::{Value, json};
use tauri::menu::{
    CheckMenuItem, CheckMenuItemBuilder, Menu, MenuBuilder, MenuEvent, MenuItemBuilder,
    MenuItemKind, PredefinedMenuItem, Submenu, SubmenuBuilder,
};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

use crate::connection::{Client, Keyword};
use crate::scripts::MenuEntry;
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

/// The submenus with windows, and all their items in order, including those that are not
/// shown because they are for the other observatory, or for other version of an actor.
struct WindowItems(Vec<(Submenu<tauri::Wry>, Vec<MenuItemKind<tauri::Wry>>)>);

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
        .text("configuration", "Configuration")
        .text("focus_plot", "Focus plot")
        .item(&item("FPS", "FPS", "CmdOrCtrl+Shift+F")?)
        .item(&item("guider", "Guider", "CmdOrCtrl+Shift+G")?)
        .item(&item("HAL", "HAL", "CmdOrCtrl+Shift+H")?)
        .item(&item(
            "keywords",
            "Keywords",
            "CmdOrCtrl+Shift+K",
        )?)
        .item(&item(
            "snapshots",
            "Snapshots",
            "CmdOrCtrl+Shift+S",
        )?)
        .build()?;

    let tcc = SubmenuBuilder::new(app, "TCC")
        .text("fiducials", "Fiducials")
        .text("interlocks", "Interlocks")
        .text("lamps", "Lamps")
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

    let mut window_items = Vec::new();
    for submenu in [&tools, &tcc, &instruments, &scripts] {
        window_items.push((submenu.clone(), submenu.items()?));
    }
    app.manage(WindowItems(window_items));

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

/// Adds the external scripts to their menu, after those included in boson. As in STUI, the
/// submenus go after the scripts that are not in one.
pub fn add_scripts(app: &AppHandle, scripts: Vec<MenuEntry>) -> tauri::Result<()> {
    let menu = app.menu().and_then(|menu| menu.get(SCRIPTS));
    let Some(menu) = menu.as_ref().and_then(|menu| menu.as_submenu()) else {
        return Ok(());
    };
    if !scripts.is_empty() {
        menu.append(&PredefinedMenuItem::separator(app)?)?;
    }
    let (others, groups) = scripts::group(scripts);
    for MenuEntry { label, name, .. } in others {
        menu.append(&MenuItemBuilder::with_id(label, name).build(app)?)?;
    }
    for (group, entries) in groups {
        let submenu = entries
            .into_iter()
            .fold(
                SubmenuBuilder::new(app, group),
                |submenu, entry| submenu.text(entry.label, entry.name),
            )
            .build()?;
        menu.append(&submenu)?;
    }
    Ok(())
}

/// Updates the items that depend on the configuration.
pub fn update(app: &AppHandle) {
    if let Err(error) = app.state::<MuteItem>().0.set_checked(is_muted(app)) {
        log::error!("Failed updating the menu: {error}");
    }
    update_windows(app);
}

/// Updates the windows in the menu after a change in the connection. This is called while
/// the client is locked, so the status cannot be read until later.
pub fn set_connection(app: &AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        // They have to be requested each time that boson connects.
        let versions: Vec<_> = windows::version_keywords().map(String::from).collect();
        app.state::<Client>().watch_keywords(&versions);
        update_windows(&app);
    });
}

/// Updates the windows in the menu if there is a new version of an actor that they use. As
/// above, the client is locked.
pub fn process(app: &AppHandle, keywords: &[Keyword]) {
    if windows::version_keywords().any(|name| keywords.iter().any(|new| new.name == name)) {
        let app = app.clone();
        tauri::async_runtime::spawn(async move { update_windows(&app) });
    }
}

/// Shows only the windows that are available at the current observatory, and with the
/// current versions of the actors.
fn update_windows(app: &AppHandle) {
    let handle = app.clone();
    // All the changes are in the main thread, so there cannot be two at the same time.
    let result = app.run_on_main_thread(move || {
        let client = handle.state::<Client>();
        let status = client.status();
        let configured = handle.state::<Store>().get_as("connection.observatory");
        let observatory = get_observatory(&status.observatory, configured);
        let get_version = |name: &str| get_text(&client.keyword(name)?);
        let result = show_window_items(&handle.state::<WindowItems>(), |id| {
            is_available(id, &observatory) && windows::has_version(id, get_version)
        });
        if let Err(error) = result {
            log::error!("Failed updating the windows in the menu: {error}");
        }
    });
    if let Err(error) = result {
        log::error!("Failed updating the windows in the menu: {error}");
    }
}

/// The observatory is the one of the connection or, without it, the one in the
/// configuration, as in `useObservatory` in the front-end.
fn get_observatory(connected: &str, configured: Option<String>) -> String {
    if connected.is_empty() {
        configured.unwrap_or_default()
    } else {
        connected.to_string()
    }
}

/// The first value of a keyword. A version such as `2.1` may be received as a number.
fn get_text(keyword: &Keyword) -> Option<String> {
    match keyword.values.first()? {
        Value::String(text) => Some(text.clone()),
        value => Some(value.to_string()),
    }
}

/// Whether a window is for this observatory. Those that are not for a single one always
/// are.
fn is_available(id: &str, observatory: &str) -> bool {
    windows::observatory(id).is_none_or(|only| only.eq_ignore_ascii_case(observatory))
}

/// The items cannot be hidden, so they are removed and added again.
fn show_window_items(items: &WindowItems, can_show: impl Fn(&str) -> bool) -> tauri::Result<()> {
    for (submenu, items) in &items.0 {
        // The number of items shown before the current one.
        let mut position = 0;
        for item in items {
            let is_shown = submenu.get(item.id()).is_some();
            if can_show(item.id().as_ref()) {
                if !is_shown {
                    submenu.insert(item, position)?;
                }
                position += 1;
            } else if is_shown {
                submenu.remove(item)?;
            }
        }
    }
    Ok(())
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn connection_has_preference_over_the_configuration() {
        let configured = |name: &str| Some(name.to_string());
        assert_eq!(get_observatory("APO", configured("LCO")), "APO");
        assert_eq!(get_observatory("LCO", configured("APO")), "LCO");
        assert_eq!(get_observatory("", configured("LCO")), "LCO");
        assert_eq!(get_observatory("", None), "");
    }

    #[test]
    fn windows_depend_on_the_observatory() {
        assert!(is_available("mcp", "APO"));
        assert!(is_available("mcp", "apo"));
        assert!(!is_available("mcp", "LCO"));
        assert!(is_available("lamps", "LCO"));
        assert!(!is_available("lamps", "APO"));
        assert!(!is_available("lamps", ""));
        for observatory in ["APO", "LCO", ""] {
            assert!(is_available("boss", observatory));
        }
    }
}
