/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: session.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! A single connection to a server of any type.

use anyhow::Result;

use super::types::{ActorReply, ConnectionSettings, Server};
use super::{amqp, tron};

#[derive(Debug)]
pub enum ConnectError {
    /// The server rejected the login. Includes the reason, for the user.
    Authentication(String),
    Other(anyhow::Error),
}

impl std::fmt::Display for ConnectError {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        match self {
            Self::Authentication(reason) => write!(f, "login rejected: {reason}"),
            Self::Other(error) => write!(f, "{error:#}"),
        }
    }
}

impl<E: Into<anyhow::Error>> From<E> for ConnectError {
    fn from(error: E) -> Self {
        Self::Other(error.into())
    }
}

/// Why a command could not be sent. Includes a message for the user.
#[derive(Debug)]
pub enum SendError {
    /// No actor has received it.
    Rejected(String),
    /// The actor may have received it.
    Unknown(String),
}

/// An open connection, used to send commands. The connection is closed when this is
/// dropped.
pub enum Session {
    Amqp(Box<amqp::Session>),
    Tron(tron::Session),
}

/// The replies received by a [`Session`].
pub enum Replies {
    Amqp(amqp::Replies),
    Tron(tron::Replies),
}

impl Session {
    /// Connects and logs in.
    pub async fn open(
        settings: &ConnectionSettings,
        password: &str,
    ) -> Result<(Self, Replies), ConnectError> {
        Ok(match &settings.server {
            Server::RabbitMq {
                virtual_host,
                exchange,
            } => {
                let (session, replies) =
                    amqp::Session::open(settings, virtual_host, exchange, password).await?;
                (
                    Self::Amqp(Box::new(session)),
                    Replies::Amqp(replies),
                )
            }
            Server::Tron { program } => {
                let (session, replies) = tron::Session::open(settings, program, password).await?;
                (Self::Tron(session), Replies::Tron(replies))
            }
        })
    }

    /// Unique name of this client in the server.
    pub fn name(&self) -> &str {
        match self {
            Self::Amqp(session) => &session.name,
            Self::Tron(session) => &session.name,
        }
    }

    /// The user to show in the status. The hub can change the one that we asked for.
    pub fn user<'a>(&'a self, settings: &'a ConnectionSettings) -> &'a str {
        match self {
            Self::Amqp(_) => &settings.user,
            Self::Tron(session) => &session.name,
        }
    }

    /// The identifiers of a new command: its commander, and the command itself.
    pub fn new_command(&self, actor: &str) -> (String, String) {
        match self {
            Self::Amqp(session) => session.new_command(actor),
            Self::Tron(session) => session.new_command(),
        }
    }

    /// Sends a command.
    pub async fn send(
        &self,
        actor: &str,
        command_string: &str,
        command_id: &str,
        commander_id: &str,
    ) -> Result<(), SendError> {
        match self {
            Self::Amqp(session) => {
                session
                    .publish(actor, command_string, command_id, commander_id)
                    .await
            }
            Self::Tron(session) => session.send(actor, command_string, command_id).await,
        }
    }
}

impl Session {
    /// The command to get the last values of some keywords of an actor, which may have
    /// been sent before we connected. It must not have any other effect.
    ///
    /// Missing if the server does not keep them. That is the case of RabbitMQ, for which
    /// we only know the values sent while boson is connected.
    pub fn keywords_command(&self, actor: &str, keywords: &[&str]) -> Option<String> {
        match self {
            Self::Amqp(_) => None,
            Self::Tron(_) => Some(tron::keywords_command(actor, keywords)),
        }
    }
}

impl Session {
    /// The commands to get the lists of users and actors, which are only needed when
    /// connecting. They must not have any other effect. RabbitMQ does not tell the clients
    /// who else is connected.
    pub fn list_commands(&self) -> &'static [&'static str] {
        match self {
            Self::Amqp(_) => &[],
            Self::Tron(_) => &[tron::USERS_COMMAND, tron::ACTORS_COMMAND],
        }
    }
}

impl Replies {
    /// Waits for the next valid reply. The error is the reason why the connection was
    /// lost.
    pub async fn next(&mut self) -> Result<ActorReply, String> {
        match self {
            Self::Amqp(replies) => replies.next().await,
            Self::Tron(replies) => replies.next().await,
        }
    }
}
