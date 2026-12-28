/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: chat.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The unread messages of the chat, and where the chat is. It is a tab of the main window
//! unless it has a window of its own, so neither of them can keep this state. The contents
//! of the chat come from the history of `msg.msg`.

use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager};

use crate::connection::{ConnectionStatus, Reply};
use crate::sounds::{SoundEvent, Sounds};
use crate::store::Store;
use crate::{CHAT_STATUS_EVENT, commands, windows};

/// The name of the window of the chat.
pub const WINDOW: &str = "chat";

#[derive(Default)]
pub struct Chat(Mutex<ChatState>);

/// The part of the state that the front-end needs.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatStatus {
    /// Messages of other users received while the user was not looking at the chat.
    pub unread: usize,
    /// Whether the chat has its own window.
    pub is_window_open: bool,
}

#[derive(Default)]
struct ChatState {
    status: ChatStatus,
    /// Whether the main window is showing the tab of the chat.
    is_tab_selected: bool,
    /// The observatory, host, and port. Both observatories can be behind the same port.
    server: Option<(String, String, u16)>,
    user: String,
}

#[derive(Debug, PartialEq, Eq)]
struct Message {
    author: String,
    text: String,
}

impl Chat {
    // Do not keep it while asking something to a window, which can need the main thread.
    fn lock(&self) -> MutexGuard<'_, ChatState> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn status(&self) -> ChatStatus {
        self.lock().status.clone()
    }
}

impl ChatState {
    fn set_connection(&mut self, status: &ConnectionStatus) {
        if !status.user.is_empty() {
            self.user.clone_from(&status.user);
        }
        // Without a server it is only disconnected, and keeps the messages.
        if status.host.is_empty() {
            return;
        }
        let server = Some((
            status.observatory.clone(),
            status.host.clone(),
            status.port,
        ));
        if self.server != server {
            self.server = server;
            self.status.unread = 0;
        }
    }

    /// The messages of other users.
    fn new_messages(&self, replies: &[Reply]) -> Vec<Message> {
        let my_name = user_name(&self.user);
        replies
            .iter()
            .filter(|reply| !reply.mine)
            .filter_map(parse_message)
            .filter(|message| message.author != my_name)
            .collect()
    }

    /// The window in which the user can see the chat.
    fn window(&self) -> Option<&'static str> {
        if self.status.is_window_open {
            Some(WINDOW)
        } else {
            self.is_tab_selected.then_some(windows::MAIN)
        }
    }
}

/// The message in a reply. The hub sends copies of the last one as `keys_msg`, which are
/// not new. See `getMessageCommand` and `parseMessages` in `Chat/messages.ts`.
fn parse_message(reply: &Reply) -> Option<Message> {
    if reply.sender != "msg" {
        return None;
    }
    let text = match reply.keywords.get("msg")?.get(1)? {
        // The new lines are sent as vertical tabs.
        Value::String(text) => text.replace('\u{b}', "\n").trim_end().to_string(),
        Value::Null => return None,
        value => value.to_string(),
    };
    let author = user_name(reply.commander.as_deref().unwrap_or_default());
    (!text.is_empty()).then(|| Message {
        author: if author.is_empty() { "?" } else { author }.to_string(),
        text,
    })
}

/// The name of a user, from the commander or from the user in the connection status. Has
/// to match `getUserName` in `Chat/messages.ts`.
fn user_name(commander: &str) -> &str {
    if let Some((client, _)) = commander.rsplit_once('.')
        && let Some((user, id)) = client.rsplit_once("-boson-")
        && !user.is_empty()
        && id.len() == 8
        && id.bytes().all(|c| matches!(c, b'0'..=b'9' | b'a'..=b'f'))
    {
        return user;
    }
    commander
        .rsplit_once('.')
        .map_or(commander, |(_, name)| name)
}

/// Updates the user, and forgets the unread messages if the server is a different one.
pub fn set_connection(app: &AppHandle, status: &ConnectionStatus) {
    update(app, |state| state.set_connection(status));
}

/// Counts the new messages and, unless the user is looking at the chat, notifies of them.
pub fn process(app: &AppHandle, replies: &[Reply]) {
    let messages = app.state::<Chat>().lock().new_messages(replies);
    if messages.is_empty() {
        return;
    }

    // Count them before checking the focus, so that none stays as unread if it changes at
    // the same time.
    app.state::<Chat>().lock().status.unread += messages.len();
    let is_viewed = is_viewed(app);
    update(app, |state| {
        if is_viewed {
            state.status.unread = 0;
        }
    });

    let notifications = app.state::<Store>().get_as("chat.notifications");
    if is_viewed || !notifications.unwrap_or(true) {
        return;
    }
    app.state::<Arc<Sounds>>().play_event(SoundEvent::Message);
    for Message { author, text } in messages {
        if let Err(error) = commands::notify(app, &author, &text) {
            log::warn!("Failed notifying of a message: {error:?}");
        }
    }
}

/// Sets whether the main window is showing the tab of the chat.
pub fn set_tab_selected(app: &AppHandle, is_selected: bool) {
    app.state::<Chat>().lock().is_tab_selected = is_selected;
    if is_viewed(app) {
        update(app, |state| state.status.unread = 0);
    }
}

/// Sets whether the chat has its own window.
pub fn set_window_open(app: &AppHandle, is_open: bool) {
    update(app, |state| state.status.is_window_open = is_open);
}

/// Marks the messages as read if the window that now has the focus shows the chat.
pub fn handle_focus(app: &AppHandle, label: &str) {
    if app.state::<Chat>().lock().window() == Some(label) {
        update(app, |state| state.status.unread = 0);
    }
}

fn is_viewed(app: &AppHandle) -> bool {
    let window = app.state::<Chat>().lock().window();
    window
        .and_then(|label| app.get_webview_window(label))
        .is_some_and(|window| commands::is_focused(&window))
}

/// Changes the state, and updates the windows and the icon.
fn update(app: &AppHandle, change: impl FnOnce(&mut ChatState)) {
    let chat = app.state::<Chat>();
    change(&mut chat.lock());

    // In the main thread, so that the last one has the last state.
    let handle = app.clone();
    let result = app.run_on_main_thread(move || {
        let status = handle.state::<Chat>().status();
        set_badge(&handle, status.unread);
        if let Err(error) = handle.emit(CHAT_STATUS_EVENT, status) {
            log::error!("Failed emitting the status of the chat: {error}");
        }
    });
    if let Err(error) = result {
        log::error!("Failed updating the status of the chat: {error}");
    }
}

/// Shows the number of unread messages in the icon. Tauri can only do it from a window,
/// but in macOS there may not be any.
#[cfg(target_os = "macos")]
fn set_badge(_app: &AppHandle, unread: usize) {
    use objc2_app_kit::NSApplication;
    use objc2_foundation::{MainThreadMarker, NSString};

    let Some(main_thread) = MainThreadMarker::new() else {
        return;
    };
    let label = (unread > 0).then(|| NSString::from_str(&unread.to_string()));
    NSApplication::sharedApplication(main_thread)
        .dockTile()
        .setBadgeLabel(label.as_deref());
}

/// Shows the number of unread messages in the icon, if the desktop supports it.
#[cfg(not(target_os = "macos"))]
fn set_badge(app: &AppHandle, unread: usize) {
    let count = i64::try_from(unread).ok().filter(|&count| count > 0);
    if let Some(window) = app.webview_windows().values().next()
        && let Err(error) = window.set_badge_count(count)
    {
        log::warn!("Failed changing the badge of the icon: {error}");
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::connection::ReplyCode;

    fn reply(sender: &str, commander: &str, text: &str) -> Reply {
        Reply {
            id: 0,
            date: 0,
            sender: sender.into(),
            commander: Some(commander.into()),
            command_id: None,
            code: ReplyCode::Done,
            internal: false,
            mine: false,
            keywords: [(
                "msg".to_string(),
                vec![json!("2026-12-25T01:02:03"), json!(text)],
            )]
            .into(),
            text: String::new(),
        }
    }

    fn connection(host: &str, user: &str) -> ConnectionStatus {
        ConnectionStatus {
            host: host.into(),
            port: 9877,
            user: user.into(),
            ..Default::default()
        }
    }

    #[test]
    fn gets_the_name_of_the_user() {
        for (commander, name) in [
            ("APO.Jose", "Jose"),
            ("Jose", "Jose"),
            ("Jose-boson-1a2b3c4d.msg", "Jose"),
            ("Jose-boson-1a2b.msg", "msg"),
            ("", ""),
        ] {
            assert_eq!(user_name(commander), name, "{commander}");
        }
    }

    #[test]
    fn only_counts_new_messages_of_others() {
        let mut state = ChatState::default();
        state.set_connection(&connection("hub", "APO.Jose"));

        let mut mine = reply("msg", "APO.Other", "sent from here");
        mine.mine = true;
        let messages = state.new_messages(&[
            reply("msg", "APO.Ana", "hello"),
            reply("keys_msg", "APO.Ana", "a copy"),
            reply("msg", "APO.Jose", "from my other computer"),
            reply("msg", "APO.Ana", ""),
            reply("tcc", "APO.Ana", "not a message"),
            mine,
        ]);
        assert_eq!(
            messages,
            [Message {
                author: "Ana".into(),
                text: "hello".into()
            }]
        );
    }

    #[test]
    fn reads_messages_with_several_lines() {
        let text = |text| parse_message(&reply("msg", "APO.Ana", text)).map(|message| message.text);
        assert_eq!(
            text("a\u{b}\u{b}  b\u{b}").as_deref(),
            Some("a\n\n  b")
        );
        assert_eq!(text("\u{b}"), None);
    }

    #[test]
    fn forgets_the_unread_messages_of_other_server() {
        let mut state = ChatState::default();
        state.set_connection(&connection("hub", "APO.Jose"));
        state.status.unread = 2;

        state.set_connection(&ConnectionStatus::default());
        state.set_connection(&connection("hub", "APO.Jose"));
        assert_eq!(state.status.unread, 2);

        state.set_connection(&connection("other", "APO.Jose"));
        assert_eq!(state.status.unread, 0);

        // The tunnels to both observatories can use the same port.
        state.status.unread = 1;
        let mut lco = connection("other", "LCO.Jose");
        lco.observatory = "LCO".into();
        state.set_connection(&lco);
        assert_eq!(state.status.unread, 0);
    }

    #[test]
    fn finds_the_window_with_the_chat() {
        let mut state = ChatState::default();
        assert_eq!(state.window(), None);
        state.is_tab_selected = true;
        assert_eq!(state.window(), Some(windows::MAIN));
        state.status.is_window_open = true;
        assert_eq!(state.window(), Some(WINDOW));
    }
}
