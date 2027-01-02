/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: menu.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The application menu.

use std::sync::{Mutex, MutexGuard, PoisonError};

use serde_json::{Value, json};
use tauri::menu::{
    CheckMenuItem, CheckMenuItemBuilder, Menu, MenuBuilder, MenuEvent, MenuItemBuilder,
    MenuItemKind, PredefinedMenuItem, Submenu, SubmenuBuilder,
};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

use crate::connection::{Client, Keyword};
use crate::scripts::{MenuEntry, Scripts};
use crate::store::Store;
use crate::{CLEAR_REPLIES_EVENT, commands, download, scripts, updates, windows};

const PREFERENCES: &str = "preferences";
const CHECK_UPDATES: &str = "check-updates";
const MUTE_SOUNDS: &str = "mute-sounds";
const ARRANGE_WINDOWS: &str = "arrange-windows";
const SAVE_WINDOWS: &str = "save-windows";
const MUTED_KEY: &str = "audio.muted";
const DOWNLOAD_LOGS: &str = "download-logs";
const CLEAR_LOGS: &str = "clear-logs";
const NEW_LOG: &str = "new-log";
const MAIN_WINDOW: &str = "main-window";
const SCRIPTS: &str = "scripts";
const STARTUP: &str = "startup";
const ENGINEERING: &str = "engineering";
const RELOAD: &str = "reload";
#[cfg(debug_assertions)]
const DEV_TOOLS: &str = "dev-tools";

/// The GTK signal that asks a widget if its shortcuts can be used.
#[cfg(target_os = "linux")]
const CAN_ACTIVATE: &str = "can-activate-accel";

/// The shortcuts of the items, by ID. Those of the windows are `Shift` and a letter of their
/// name, or `Alt` if it is already used. Do not use those of the system: in macOS
/// `Cmd+Shift+Q` closes the session, `Cmd+Alt+D` hides the Dock, and `Cmd+Shift+V` pastes
/// without format, and in Linux `Ctrl+Shift+U` writes a character, and `Ctrl+Alt+T` and
/// `Ctrl+Alt+L` open a terminal and lock the screen.
const SHORTCUTS: &[(&str, &str)] = &[
    (PREFERENCES, "CmdOrCtrl+,"),
    (CHECK_UPDATES, "CmdOrCtrl+Alt+U"),
    (MUTE_SOUNDS, "CmdOrCtrl+Shift+M"),
    (ARRANGE_WINDOWS, "CmdOrCtrl+Alt+R"),
    (SAVE_WINDOWS, "CmdOrCtrl+Alt+S"),
    (CLEAR_LOGS, "CmdOrCtrl+K"),
    (RELOAD, "CmdOrCtrl+R"),
    #[cfg(debug_assertions)]
    (DEV_TOOLS, "CmdOrCtrl+Alt+I"),
    (NEW_LOG, "CmdOrCtrl+N"),
    ("alerts", "CmdOrCtrl+Shift+A"),
    ("chat", "CmdOrCtrl+Shift+C"),
    ("collimate", "CmdOrCtrl+Shift+E"),
    ("configuration", "CmdOrCtrl+Alt+C"),
    ("ephemeris", "CmdOrCtrl+Alt+E"),
    ("focus_plot", "CmdOrCtrl+Shift+P"),
    ("FPS", "CmdOrCtrl+Shift+F"),
    ("fvc", "CmdOrCtrl+Alt+V"),
    ("guide_monitor", "CmdOrCtrl+Alt+G"),
    ("guider", "CmdOrCtrl+Shift+G"),
    ("HAL", "CmdOrCtrl+Shift+H"),
    ("keywords", "CmdOrCtrl+Shift+K"),
    ("snapshots", "CmdOrCtrl+Shift+S"),
    ("weather", "CmdOrCtrl+Alt+W"),
    ("axis_error", "CmdOrCtrl+Shift+X"),
    ("fiducials", "CmdOrCtrl+Alt+F"),
    ("interlocks", "CmdOrCtrl+Shift+I"),
    ("lamps", "CmdOrCtrl+Shift+L"),
    ("mcp", "CmdOrCtrl+Alt+M"),
    ("mirrorstatus", "CmdOrCtrl+Shift+R"),
    ("slew", "CmdOrCtrl+Shift+O"),
    ("status", "CmdOrCtrl+Shift+T"),
    ("telescope_controls", "CmdOrCtrl+Shift+N"),
    ("apogee", "CmdOrCtrl+Alt+A"),
    ("boss", "CmdOrCtrl+Shift+B"),
    ("bossmonitor", "CmdOrCtrl+Alt+B"),
    (MAIN_WINDOW, "CmdOrCtrl+0"),
];

/// The windows in the _Scripts_ menu and its submenus, with their names. An external script
/// with one of these names is not shown.
const SCRIPT_WINDOWS: [(&str, &str); 4] = [
    ("altitude_calculator", "Altitude calculator"),
    ("angle_converter", "Angle converter"),
    ("function_log", "Log function"),
    ("loop_commands", "Loop commands"),
];
const ENGINEERING_WINDOWS: [(&str, &str); 1] = [("gfa_focus_sweep", "GFA focus sweep")];
const STARTUP_WINDOWS: [(&str, &str); 5] = [
    ("apogee_dark", "APOGEE short dark"),
    ("boss_calibrations", "BOSS calibrations"),
    ("versions", "Get versions"),
    ("startup_status", "Status"),
    ("test_actors", "Test actors"),
];

/// The names of the scripts that are part of boson.
pub fn script_names() -> impl Iterator<Item = &'static str> {
    SCRIPT_WINDOWS
        .into_iter()
        .chain(ENGINEERING_WINDOWS)
        .chain(STARTUP_WINDOWS)
        .map(|(_, name)| name)
}

/// The item to mute the sounds, which has to match the configuration.
struct MuteItem(CheckMenuItem<tauri::Wry>);

/// The submenus with windows, and all their items in order, including those that are not
/// shown because they are for the other observatory, or for other version of an actor.
struct WindowItems(Mutex<Vec<SubmenuItems>>);
type SubmenuItems = (Submenu<tauri::Wry>, Vec<MenuItemKind<tauri::Wry>>);

impl WindowItems {
    fn lock(&self) -> MutexGuard<'_, Vec<SubmenuItems>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

fn shortcut(id: &str) -> Option<&'static str> {
    SHORTCUTS
        .iter()
        .find(|(item, _)| *item == id)
        .map(|(_, shortcut)| *shortcut)
}

pub fn build(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let item = |id: &str, text: &str| {
        let item = MenuItemBuilder::with_id(id, text);
        match shortcut(id) {
            Some(shortcut) => item.accelerator(shortcut),
            None => item,
        }
        .build(app)
    };

    let mute = CheckMenuItemBuilder::with_id(MUTE_SOUNDS, "Mute sounds");
    let mute = match shortcut(MUTE_SOUNDS) {
        Some(shortcut) => mute.accelerator(shortcut),
        None => mute,
    }
    .build(app)?;
    app.manage(MuteItem(mute.clone()));

    let boson = SubmenuBuilder::new(app, "boson");
    #[cfg(target_os = "macos")]
    let boson = boson.about(None).separator();
    let boson = boson
        .item(&item(PREFERENCES, "Preferences ...")?)
        .item(&item(CHECK_UPDATES, "Check for updates ...")?)
        .separator()
        .item(&mute)
        .item(&item(ARRANGE_WINDOWS, "Arrange windows")?)
        .item(&item(SAVE_WINDOWS, "Save window positions")?)
        .item(&item(DOWNLOAD_LOGS, "Download logs ...")?)
        .item(&item(CLEAR_LOGS, "Clear logs")?);
    // In Linux the items to quit, and to close, minimise, or expand a window, do not do
    // anything and are always disabled.
    #[cfg(target_os = "macos")]
    let boson = boson
        .separator()
        .services()
        .separator()
        .hide()
        .hide_others()
        .show_all()
        .separator()
        .quit();
    let boson = boson.build()?;

    let edit = SubmenuBuilder::new(app, "Edit")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all()
        .build()?;

    let view = SubmenuBuilder::new(app, "View").item(&item(RELOAD, "Reload window")?);
    #[cfg(target_os = "macos")]
    let view = view.fullscreen();
    #[cfg(debug_assertions)]
    let view = view.item(&item(DEV_TOOLS, "Open Developer Tools")?);
    let view = view.build()?;

    // In groups by subject. The groups, and the windows in each one, are sorted by importance.
    let tools = SubmenuBuilder::new(app, "Tools")
        .item(&item(NEW_LOG, "New log window ...")?)
        .separator()
        // The macros, the design, and the robots.
        .item(&item("FPS", "FPS")?)
        .item(&item("HAL", "HAL")?)
        .item(&item("configuration", "Configuration")?)
        .item(&item("snapshots", "Snapshots")?)
        .item(&item("fvc", "FVC")?)
        .separator()
        // Guiding and focus.
        .item(&item("guider", "Guider")?)
        .item(&item("focus_plot", "Focus plot")?)
        .item(&item("guide_monitor", "Guide monitor")?)
        .item(&item("collimate", "Collimate")?)
        .separator()
        // Messages from the actors and the users.
        .item(&item("alerts", "Alerts")?)
        .item(&item("chat", "Chat")?)
        .item(&item("keywords", "Keywords")?)
        .separator()
        // The sky and the site.
        .item(&item("ephemeris", "Ephemeris")?)
        .item(&item("weather", "Weather")?)
        .build()?;

    let tcc = SubmenuBuilder::new(app, "TCC")
        .item(&item("axis_error", "Axis error")?)
        .item(&item("fiducials", "Fiducials")?)
        .item(&item("interlocks", "Interlocks")?)
        .item(&item("lamps", "Lamps")?)
        .item(&item("mcp", "MCP")?)
        .item(&item("mirrorstatus", "Mirror status")?)
        .item(&item("slew", "Slews and offsets")?)
        .item(&item("status", "Status")?)
        .item(&item("telescope_controls", "Telescope controls")?)
        .build()?;

    let instruments = SubmenuBuilder::new(app, "Instruments")
        .item(&item("apogee", "APOGEE")?)
        .item(&item("boss", "BOSS")?)
        .item(&item("bossmonitor", "BOSS monitor")?)
        .build()?;

    // The scripts of STUI are in submenus with the same names. As for the external ones,
    // the submenus go first.
    let add = |submenu: SubmenuBuilder<'_, _, _>, windows: &[(&str, &str)]| {
        windows
            .iter()
            .fold(submenu, |submenu, (id, name)| {
                submenu.text(*id, *name)
            })
            .build()
    };
    let engineering = add(
        SubmenuBuilder::with_id(app, ENGINEERING, "Engineering"),
        &ENGINEERING_WINDOWS,
    )?;
    let startup = add(
        SubmenuBuilder::with_id(app, STARTUP, "Startup"),
        &STARTUP_WINDOWS,
    )?;
    let scripts = add(
        SubmenuBuilder::with_id(app, SCRIPTS, "Scripts")
            .item(&engineering)
            .item(&startup),
        &SCRIPT_WINDOWS,
    )?;

    let mut window_items = Vec::new();
    for submenu in [&tools, &tcc, &instruments, &scripts, &engineering, &startup] {
        window_items.push((submenu.clone(), submenu.items()?));
    }
    app.manage(WindowItems(Mutex::new(window_items)));

    let window = SubmenuBuilder::new(app, "Window").item(&item(MAIN_WINDOW, "Main window")?);
    #[cfg(target_os = "macos")]
    let window = window.separator().minimize().close_window();
    let window = window.build()?;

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

/// Prepares the menu bar of a window. In Linux each window has one, but only the bar of the
/// main window is shown. The shortcuts work in all of them.
#[cfg(target_os = "linux")]
pub fn set_up_bar(window: &WebviewWindow) -> tauri::Result<()> {
    use gtk::prelude::*;

    if window.label() != windows::MAIN {
        window.hide_menu()?;
    }
    let handle = window.clone();
    window.run_on_main_thread(move || {
        let Ok(contents) = handle.default_vbox() else {
            return;
        };
        let bar = contents
            .children()
            .into_iter()
            .find_map(|child| child.downcast::<gtk::MenuBar>().ok());
        let Some(bar) = bar else {
            log::error!("{} does not have a menu bar", handle.label());
            return;
        };
        // The shortcuts of all the windows are in the same group, and GTK uses the first item
        // whose bar accepts it. By default those are the bars that are visible, so `Ctrl+Z`
        // would change the main window, and nothing would work if it is closed.
        bar.connect_local(CAN_ACTIVATE, false, |values| {
            let bar = values[0].get::<gtk::MenuBar>().ok();
            let is_active = bar
                .as_ref()
                .and_then(|bar| bar.toplevel()?.downcast::<gtk::Window>().ok())
                .is_some_and(|window| window.is_active());
            if let Some(bar) = bar.filter(|_| !is_active) {
                // Otherwise GTK would then use the default.
                bar.stop_signal_emission_by_name(CAN_ACTIVATE);
            }
            // GTK needs a value, so do not return `None`.
            Some(is_active.to_value())
        });
    })
}

/// Adds the external scripts to their menu, after those included in boson. They are
/// already sorted by name, and the submenus go before the scripts that are not in one.
pub fn add_scripts(app: &AppHandle, scripts: Vec<MenuEntry>) -> tauri::Result<()> {
    let menu = app.menu().and_then(|menu| menu.get(SCRIPTS));
    let Some(menu) = menu.as_ref().and_then(|menu| menu.as_submenu()) else {
        return Ok(());
    };
    let (others, mut groups) = scripts::group(scripts);
    let to_items = |entries: Vec<MenuEntry>| {
        entries
            .into_iter()
            .map(|MenuEntry { label, name, .. }| {
                let item = MenuItemBuilder::with_id(label, name).build(app)?;
                Ok(MenuItemKind::MenuItem(item))
            })
            .collect::<tauri::Result<Vec<_>>>()
    };
    let separator =
        || PredefinedMenuItem::separator(app).map(|item| vec![MenuItemKind::Predefined(item)]);

    let state = app.state::<WindowItems>();
    let mut submenus = state.lock();

    // Those in a group with the name of a submenu of boson are added to it.
    for (submenu, items) in submenus.iter_mut() {
        if ![ENGINEERING, STARTUP].contains(&submenu.id().as_ref()) {
            continue;
        }
        let name = submenu.text()?;
        let position = groups
            .iter()
            .position(|(group, _)| is_same_group(group, &name));
        if let Some(position) = position {
            append(submenu, items, separator()?)?;
            append(
                submenu,
                items,
                to_items(groups.remove(position).1)?,
            )?;
        }
    }

    let mut added = Vec::new();
    if !others.is_empty() || !groups.is_empty() {
        added = separator()?;
    }
    for (group, entries) in groups {
        let submenu = SubmenuBuilder::new(app, group).build()?;
        let mut items = Vec::new();
        append(&submenu, &mut items, to_items(entries)?)?;
        added.push(MenuItemKind::Submenu(submenu.clone()));
        submenus.push((submenu, items));
    }
    added.extend(to_items(others)?);
    let items = submenus
        .iter_mut()
        .find(|(submenu, _)| submenu.id() == menu.id());
    if let Some((_, items)) = items {
        append(menu, items, added)?;
    }
    Ok(())
}

/// Adds items at the end of a submenu, and to the list of all those that it can have.
fn append(
    submenu: &Submenu<tauri::Wry>,
    items: &mut Vec<MenuItemKind<tauri::Wry>>,
    added: Vec<MenuItemKind<tauri::Wry>>,
) -> tauri::Result<()> {
    for item in added {
        submenu.append(&item)?;
        items.push(item);
    }
    Ok(())
}

/// The case of the names does not matter, as in `scripts::group`.
fn is_same_group(group: &str, submenu: &str) -> bool {
    group.to_lowercase() == submenu.to_lowercase()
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
            if scripts::is_script(id) {
                return handle.state::<Scripts>().is_for(id, &observatory);
            }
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
    let submenus = items.lock();
    // A submenu is shown if any of its items is.
    let can_show_item = |item: &MenuItemKind<_>| match item {
        MenuItemKind::Submenu(submenu) => submenus
            .iter()
            .find(|(other, _)| other.id() == submenu.id())
            .is_none_or(|(_, items)| {
                items.iter().any(|item| {
                    !matches!(item, MenuItemKind::Predefined(_)) && can_show(item.id().as_ref())
                })
            }),
        item => can_show(item.id().as_ref()),
    };

    for (submenu, items) in submenus.iter() {
        let can_show: Vec<_> = items
            .iter()
            .map(|item| match item {
                MenuItemKind::Predefined(_) => None,
                item => Some(can_show_item(item)),
            })
            .collect();
        // The number of items shown before the current one.
        let mut position = 0;
        for (item, can_show) in items.iter().zip(show_separators(&can_show)) {
            let is_shown = submenu.get(item.id()).is_some();
            if can_show {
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

/// Which items are shown. The separators, which are `None`, need an item at both sides.
fn show_separators(items: &[Option<bool>]) -> Vec<bool> {
    let mut has_previous = false;
    items
        .iter()
        .enumerate()
        .map(|(index, item)| {
            let is_shown = item.unwrap_or_else(|| {
                let next = items[index + 1..].iter().map_while(|item| *item);
                has_previous && next.into_iter().any(|is_shown| is_shown)
            });
            has_previous |= is_shown;
            is_shown
        })
        .collect()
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
            // The result is shown in a dialog over the main window.
            let handle = app.clone();
            tauri::async_runtime::spawn(async move { updates::check_manually(&handle).await });
            windows::open(app, "main")
        }
        MUTE_SOUNDS => {
            let is_muted = is_muted(app);
            app.state::<Store>().set(MUTED_KEY, json!(!is_muted));
            commands::notify_store_change(app, MUTED_KEY, None);
            Ok(())
        }
        ARRANGE_WINDOWS => windows::arrange_all(app),
        SAVE_WINDOWS => {
            windows::save_all(app);
            Ok(())
        }
        DOWNLOAD_LOGS => {
            download::download_logs(app, focused_window(app));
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
    use std::collections::HashSet;

    use super::*;

    #[test]
    fn shortcuts_are_unique() {
        // Those of the predefined items.
        let mut used: HashSet<String> = ["A", "C", "H", "M", "Q", "V", "W", "X", "Z"]
            .map(|key| format!("CmdOrCtrl+{key}"))
            .into();
        used.extend(["CmdOrCtrl+Shift+Z", "CmdOrCtrl+Alt+H"].map(String::from));
        let mut ids = HashSet::new();
        for (id, shortcut) in SHORTCUTS {
            assert!(ids.insert(id), "{id}");
            assert!(used.insert(shortcut.to_string()), "{shortcut}");
        }
    }

    #[test]
    fn windows_have_a_shortcut() {
        // The main window has its own ID in the menu, the signals are opened from the
        // interlocks, and the scripts do not have them.
        let others = [
            windows::MAIN,
            "signals",
            "altitude_calculator",
            "angle_converter",
            "apogee_dark",
            "boss_calibrations",
            "function_log",
            "gfa_focus_sweep",
            "loop_commands",
            "startup_status",
            "test_actors",
            "versions",
        ];
        for name in windows::names() {
            assert_eq!(
                shortcut(name).is_none(),
                others.contains(name),
                "{name}"
            );
        }
    }

    #[test]
    fn connection_has_preference_over_the_configuration() {
        let configured = |name: &str| Some(name.to_string());
        assert_eq!(get_observatory("APO", configured("LCO")), "APO");
        assert_eq!(get_observatory("LCO", configured("APO")), "LCO");
        assert_eq!(get_observatory("", configured("LCO")), "LCO");
        assert_eq!(get_observatory("", None), "");
    }

    #[test]
    fn the_windows_of_the_scripts_exist() {
        for (id, _) in SCRIPT_WINDOWS
            .into_iter()
            .chain(ENGINEERING_WINDOWS)
            .chain(STARTUP_WINDOWS)
        {
            assert!(windows::exists(id), "{id}");
        }
        assert!(script_names().any(|name| name == "GFA focus sweep"));
    }

    #[test]
    fn hides_the_separators_without_items() {
        let (yes, no) = (Some(true), Some(false));
        assert_eq!(
            show_separators(&[yes, None, no, yes]),
            [true, true, false, true]
        );
        assert_eq!(
            show_separators(&[yes, None, no]),
            [true, false, false]
        );
        assert_eq!(
            show_separators(&[no, None, yes]),
            [false, false, true]
        );
        assert_eq!(
            show_separators(&[yes, None, no, None, yes]),
            [true, false, false, true, true]
        );
    }

    #[test]
    fn the_case_of_the_groups_does_not_matter() {
        assert!(is_same_group("startup", "Startup"));
        assert!(!is_same_group("Start", "Startup"));
    }

    #[test]
    fn windows_depend_on_the_observatory() {
        // The submenu does not have the name of a window, so it is always shown.
        assert!(!windows::exists(STARTUP));
        assert!(is_available(STARTUP, "LCO"));
        assert!(!is_available("telescope_controls", "LCO"));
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
