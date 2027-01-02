/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: types.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Types shared by all the types of servers and the front-end.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;

/// Parameters used to connect to the server.
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionSettings {
    pub observatory: String,
    pub user: String,
    pub host: String,
    pub port: u16,
    #[serde(flatten)]
    pub server: Server,
}

/// The type of server, with the parameters that only it uses.
#[derive(Clone, Debug, Deserialize)]
#[serde(tag = "serverType", rename_all_fields = "camelCase")]
pub enum Server {
    /// The exchange used by the CLU actors.
    #[serde(rename = "rabbitmq")]
    RabbitMq {
        virtual_host: String,
        exchange: String,
    },
    #[serde(rename = "tron")]
    Tron {
        /// The account in the hub. The user is only a name to identify who sends the
        /// commands.
        program: String,
    },
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ConnectionState {
    #[default]
    Disconnected,
    Connecting,
    Connected,
    /// The connection failed or was lost, and we are waiting to try again.
    Reconnecting,
    /// There is no username or password for this connection.
    LoginRequired,
    /// The server rejected the login.
    AuthenticationFailed,
}

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionStatus {
    pub state: ConnectionState,
    pub observatory: String,
    pub user: String,
    pub host: String,
    pub port: u16,
    /// UNIX time, in milliseconds, at which the connection was established.
    pub connected_at: Option<i64>,
    /// Explanation of the last failure, or of why this is not the connection that the user
    /// asked for.
    pub message: Option<String>,
}

impl ConnectionStatus {
    pub fn new(state: ConnectionState, settings: &ConnectionSettings) -> Self {
        Self {
            state,
            observatory: settings.observatory.clone(),
            user: settings.user.clone(),
            host: settings.host.clone(),
            port: settings.port,
            connected_at: None,
            message: None,
        }
    }

    pub fn with_message(mut self, message: impl Into<String>) -> Self {
        self.message = Some(message.into());
        self
    }
}

/// Message codes. See `clu.base.MessageCode`. Tron uses the same ones.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub enum ReplyCode {
    /// boson has sent a command. Only used by boson, never received from an actor.
    #[serde(rename = "s")]
    Sent,
    #[serde(rename = ">")]
    Started,
    #[serde(rename = "d")]
    Debug,
    #[serde(rename = "i")]
    Info,
    #[serde(rename = "w")]
    Warning,
    #[serde(rename = "e")]
    Error,
    #[serde(rename = "!")]
    Critical,
    #[serde(rename = "f")]
    Failed,
    #[serde(rename = ":")]
    Done,
}

impl ReplyCode {
    /// Converts a CLU message code.
    pub fn from_clu(code: &str) -> Option<Self> {
        Some(match code {
            ">" => Self::Started,
            "d" => Self::Debug,
            "i" => Self::Info,
            "w" => Self::Warning,
            "e" => Self::Error,
            "!" => Self::Critical,
            "f" => Self::Failed,
            ":" => Self::Done,
            _ => return None,
        })
    }

    /// Whether the command failed. As in CLU, a critical message fails the command.
    pub fn is_failed(self) -> bool {
        matches!(self, Self::Failed | Self::Critical)
    }

    /// Whether a reply with this code is the last one of a command.
    pub fn is_final(self) -> bool {
        self == Self::Done || self.is_failed()
    }
}

/// The keywords in a reply. The values are always a list, which is empty if the keyword
/// does not have a value.
pub type Keywords = BTreeMap<String, Vec<Value>>;

/// Converts the values of a keyword to the form that they must have in [`Keywords`].
///
/// This hides the differences between servers. Tron does not distinguish between a value
/// and a list with one element, or between a keyword without value and a null one.
pub fn keyword_values(values: Vec<Value>) -> Vec<Value> {
    match values.as_slice() {
        [Value::Null] => Vec::new(),
        _ => values,
    }
}

/// Whether `commander_id` is the client `name`, or something acting on its behalf.
pub fn is_commander(name: &str, commander_id: &str) -> bool {
    commander_id
        .strip_prefix(name)
        .is_some_and(|rest| rest.is_empty() || rest.starts_with('.'))
}

/// A command that an actor is going to receive.
#[derive(Clone, Debug, PartialEq)]
pub struct Announcement {
    pub command_id: String,
    pub actor: String,
    /// Without the actor.
    pub command: String,
}

/// A reply from an actor, as received by a session.
#[derive(Clone, Debug, PartialEq)]
pub struct ActorReply {
    pub sender: String,
    /// The actor to which the keywords belong. It is the sender, except when something
    /// else sends a copy of the last values.
    pub actor: String,
    /// Who sent the command. Missing if this is not a reply to a command.
    pub commander_id: Option<String>,
    /// Unique among all the commands, regardless of who sent them.
    pub command_id: Option<String>,
    pub code: ReplyCode,
    pub internal: bool,
    pub keywords: Keywords,
    /// The text to show.
    pub text: String,
    /// If this is not from an actor but the server saying that someone sent a command. Only
    /// Tron does it. In RabbitMQ boson would have to receive the commands, and then the broker
    /// would not report those sent to an actor that is not connected. For that reason it is
    /// not sent to the front-end.
    pub announcement: Option<Announcement>,
    /// Why the server did not send the command to the actor, if this is its reply saying
    /// so. Only Tron does it. RabbitMQ reports it when sending the command.
    pub rejection: Option<String>,
}

impl ActorReply {
    /// Formats a reply as `<commander> <sender> <code> <body>`. The commander of the
    /// messages that are not a reply to a command is `.<actor>`.
    pub fn format_text(commander: &str, sender: &str, code: ReplyCode, body: &str) -> String {
        let code = match serde_json::to_value(code) {
            Ok(Value::String(code)) => code,
            _ => String::new(),
        };
        format!("{commander} {sender} {code} {body}")
            .trim_end()
            .to_string()
    }
}

/// A reply sent to the front-end.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Reply {
    /// Sequential identifier, unique while the application runs.
    pub id: u64,
    /// UNIX time, in milliseconds, at which the reply was received.
    pub date: i64,
    pub sender: String,
    /// Who sent the command. Missing if this is not a reply to a command.
    pub commander: Option<String>,
    pub command_id: Option<String>,
    pub code: ReplyCode,
    pub internal: bool,
    /// Whether this is a reply to a command sent by this instance of boson.
    pub mine: bool,
    pub keywords: Keywords,
    /// The text to show.
    pub text: String,
}

/// The outcome of a command.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandResult {
    pub command_id: String,
    pub succeeded: bool,
    /// Why the command failed, if boson knows. Failures reported by the actor are
    /// in its replies.
    pub error: Option<String>,
    /// Whether it is certain that no actor received the command, for example because it is
    /// not connected.
    pub rejected: bool,
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn reads_settings_of_each_server() {
        let settings = |server_type: &str| {
            serde_json::from_value::<ConnectionSettings>(json!({
                "name": "Profile", "observatory": "APO", "user": "me", "host": "localhost",
                "port": 1, "serverType": server_type, "program": "apo", "virtualHost": "/",
                "exchange": "sdss_exchange",
            }))
        };
        assert!(matches!(
            settings("tron").unwrap().server,
            Server::Tron { program } if program == "apo"
        ));
        assert!(matches!(
            settings("rabbitmq").unwrap().server,
            Server::RabbitMq { virtual_host, .. } if virtual_host == "/"
        ));
        assert!(settings("other").is_err());
    }

    #[test]
    fn recognises_commanders() {
        assert!(is_commander("APO.Jose", "APO.Jose"));
        assert!(is_commander("APO.Jose", "APO.Jose.hal"));
        assert!(!is_commander("APO.Jose", "APO.Jose_2"));
        assert!(!is_commander("APO.Jose", "APO"));
    }
}
