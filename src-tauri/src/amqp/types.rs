/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: types.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Types shared between the AMQP client and the front-end.

use serde::{Deserialize, Serialize};

/// Parameters used to connect to the broker.
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionSettings {
    pub observatory: String,
    pub user: String,
    pub host: String,
    pub port: u16,
    pub virtual_host: String,
    pub exchange: String,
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
    /// The broker rejected the username or password.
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
    /// Explanation of the last failure.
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

/// Message codes. See `clu.base.MessageCode`.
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

/// A message to be displayed in the log.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Reply {
    /// Sequential identifier, unique while the application runs.
    pub id: u64,
    /// UNIX time, in milliseconds, at which the reply was received.
    pub date: i64,
    pub sender: String,
    pub command_id: Option<String>,
    pub code: ReplyCode,
    pub internal: bool,
    /// Whether this is a reply to a command sent by this instance of boson.
    pub mine: bool,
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
}
