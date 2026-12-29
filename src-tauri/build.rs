/// The functions that the front-end can call, which have to be allowed in `capabilities`.
/// Otherwise all the windows, including those of the external scripts, could call them.
const COMMANDS: &[&str] = &[
    "store_load",
    "store_set",
    "store_delete",
    "store_clear",
    "connection_status",
    "connect",
    "disconnect",
    "set_password",
    "send_command",
    "get_replies",
    "watch_keywords",
    "keyword_history",
    "keyword_changes",
    "clock_offset",
    "fetch_file",
    "open_in_browser",
    "open_link",
    "open_in_ds9",
    "chat_status",
    "set_chat_tab_selected",
    "open_window",
    "set_content_height",
    "show_all_contents",
    "list_sounds",
    "play_sound",
    "add_sound",
    "save_text",
    "update_status",
    "release_notes",
    "install_update",
    "script_info",
    "script_settings",
    "check_command",
    "sleep",
];

fn main() {
    let manifest = tauri_build::AppManifest::new().commands(COMMANDS);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("failed to run the build script of Tauri");
}
