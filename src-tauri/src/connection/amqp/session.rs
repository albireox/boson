/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: session.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! A single connection to the broker.

use std::time::Duration;

use anyhow::{Context, Result, anyhow};
use futures_util::StreamExt;
use lapin::options::{
    BasicConsumeOptions, BasicPublishOptions, ConfirmSelectOptions, ExchangeDeclareOptions,
    QueueBindOptions, QueueDeclareOptions,
};
use lapin::protocol::{AMQPErrorKind, AMQPHardError, AMQPSoftError};
use lapin::types::{FieldTable, ShortString};
use lapin::uri::{AMQPAuthority, AMQPQueryString, AMQPScheme, AMQPUri, AMQPUserInfo};
use lapin::{
    BasicProperties, Channel, Confirmation, Connection, ConnectionProperties, Consumer, ErrorKind,
    ExchangeKind,
};
use serde_json::json;
use tokio::sync::Mutex;
use tokio::time::timeout;
use uuid::Uuid;

use super::message::{command_properties, parse_reply};
use crate::connection::session::{ConnectError, SendError};
use crate::connection::types::{ActorReply, ConnectionSettings};

/// Time to wait for the TCP connection and login.
const CONNECT_TIMEOUT: Duration = Duration::from_secs(10);
/// Time to wait for the broker to confirm that a command has been routed.
const PUBLISH_TIMEOUT: Duration = Duration::from_secs(10);
/// Heartbeat interval in seconds. A dead link is detected after missing two.
const HEARTBEAT: u16 = 10;

/// An open connection. Replies and commands use different channels because RabbitMQ
/// closes the channel when it refuses a command.
pub struct Session {
    connection: Connection,
    commands: Mutex<Channel>,
    exchange: ShortString,
    replies_queue: String,
    /// Unique name of this client. Starts with the account name.
    pub name: String,
}

/// The replies of all the actors.
pub struct Replies(Consumer);

impl Session {
    pub async fn open(
        settings: &ConnectionSettings,
        virtual_host: &str,
        exchange: &str,
        password: &str,
    ) -> Result<(Self, Replies), ConnectError> {
        // The unique part allows several connections with the same account. It changes
        // every time that we connect because after losing the connection the broker can
        // take a while to release the previous (exclusive) queue.
        let id = Uuid::new_v4().simple().to_string();
        let name = format!("{}-boson-{}", settings.user, &id[..8]);

        let connection = timeout(
            CONNECT_TIMEOUT,
            connect(settings, virtual_host, password, &name),
        )
        .await
        .map_err(|_| anyhow!("timed out connecting to the broker"))??;

        // From here on the connection is closed if it is dropped.
        let replies = connection.create_channel().await?;

        // The exchange belongs to the broker (or, for now, to the actors). Only check
        // that it exists, which works for any type of exchange and does not require
        // permission to create it.
        let exchange = ShortString::try_new(exchange)?;
        replies
            .exchange_declare(
                exchange.clone(),
                ExchangeKind::Topic,
                ExchangeDeclareOptions {
                    passive: true,
                    ..Default::default()
                },
                FieldTable::default(),
            )
            .await
            .map_err(|error| match soft_error(&error) {
                Some(AMQPSoftError::NOTFOUND) => anyhow!(
                    "the exchange {exchange} does not exist. There may be no actors running"
                ),
                _ => anyhow!(error).context("failed checking the exchange"),
            })?;

        let replies_queue = format!("{name}_replies");
        let queue = ShortString::try_new(replies_queue.as_str())?;
        replies
            .queue_declare(
                queue.clone(),
                QueueDeclareOptions {
                    exclusive: true,
                    auto_delete: true,
                    ..Default::default()
                },
                FieldTable::default(),
            )
            .await
            .context("failed creating the replies queue")?;
        replies
            .queue_bind(
                queue.clone(),
                exchange.clone(),
                "reply.#".into(),
                QueueBindOptions::default(),
                FieldTable::default(),
            )
            .await
            .context("failed subscribing to the replies")?;
        let consumer = replies
            .basic_consume(
                queue,
                ShortString::try_new(name.as_str())?,
                BasicConsumeOptions {
                    no_ack: true,
                    exclusive: true,
                    ..Default::default()
                },
                FieldTable::default(),
            )
            .await
            .context("failed consuming the replies")?;

        let commands = open_commands_channel(&connection).await?;

        Ok((
            Self {
                connection,
                commands: Mutex::new(commands),
                exchange,
                replies_queue,
                name,
            },
            Replies(consumer),
        ))
    }

    /// The identifiers of a new command. As in CLU, the commander includes the actor.
    pub fn new_command(&self, actor: &str) -> (String, String) {
        (
            format!("{}.{actor}", self.name),
            Uuid::new_v4().to_string(),
        )
    }

    /// Sends a command and waits until the broker has delivered it to the actor.
    pub async fn publish(
        &self,
        actor: &str,
        command_string: &str,
        command_id: &str,
        commander_id: &str,
    ) -> Result<(), SendError> {
        let routing_key = ShortString::try_new(format!("command.{actor}"))
            .map_err(|_| SendError::Rejected("the name of the actor is too long".into()))?;
        let properties = command_properties(command_id, commander_id, &self.replies_queue)
            .map_err(|error| SendError::Rejected(error.to_string()))?;
        let payload = json!({ "command_string": command_string }).to_string();

        // Commands are sent one at a time. If the broker refuses one it closes the
        // channel, which would also affect any other command waiting for confirmation.
        let mut channel = self.commands.lock().await;
        if !channel.status().connected() {
            *channel = timeout(
                PUBLISH_TIMEOUT,
                open_commands_channel(&self.connection),
            )
            .await
            .map_err(|_| SendError::Rejected("the broker is not responding".into()))?
            .map_err(|error| SendError::Rejected(format!("failed opening a channel: {error}")))?;
        }

        let confirmation = timeout(
            PUBLISH_TIMEOUT,
            publish_and_confirm(
                &channel,
                self.exchange.clone(),
                routing_key,
                payload.as_bytes(),
                properties,
            ),
        )
        .await;

        match confirmation {
            Ok(Ok(Confirmation::Nack(None))) => Err(SendError::Unknown(
                "the broker rejected the command".into(),
            )),
            // The broker returns the message if there is no queue for that actor.
            Ok(Ok(confirmation)) => match confirmation.take_message() {
                Some(_) => Err(SendError::Rejected(format!(
                    "{actor} is not connected"
                ))),
                None => Ok(()),
            },
            Ok(Err(error)) if soft_error(&error) == Some(AMQPSoftError::ACCESSREFUSED) => Err(
                SendError::Rejected(format!("not allowed to command {actor}")),
            ),
            Ok(Err(error)) => Err(SendError::Unknown(format!(
                "failed sending the command: {error}"
            ))),
            Err(_) => Err(SendError::Unknown(
                "the broker did not confirm the command, which may still be executed".into(),
            )),
        }
    }
}

impl Replies {
    pub async fn next(&mut self) -> Result<ActorReply, String> {
        while let Some(delivery) = self.0.next().await {
            let delivery = delivery.map_err(|error| format!("lost the connection: {error}"))?;
            match parse_reply(&delivery.properties, &delivery.data) {
                Ok(reply) => return Ok(reply),
                Err(error) => log::warn!(
                    "Ignoring invalid message with routing key {}: {error:#}",
                    delivery.routing_key
                ),
            }
        }
        Err("the broker stopped sending replies".into())
    }
}

async fn publish_and_confirm(
    channel: &Channel,
    exchange: ShortString,
    routing_key: ShortString,
    payload: &[u8],
    properties: BasicProperties,
) -> lapin::Result<Confirmation> {
    let options = BasicPublishOptions {
        mandatory: true,
        ..Default::default()
    };
    channel
        .basic_publish(
            exchange,
            routing_key,
            options,
            payload,
            properties,
        )
        .await?
        .await
}

async fn open_commands_channel(connection: &Connection) -> lapin::Result<Channel> {
    let channel = connection.create_channel().await?;
    channel
        .confirm_select(ConfirmSelectOptions::default())
        .await?;
    Ok(channel)
}

async fn connect(
    settings: &ConnectionSettings,
    virtual_host: &str,
    password: &str,
    name: &str,
) -> Result<Connection, ConnectError> {
    let uri = AMQPUri {
        scheme: AMQPScheme::AMQP,
        authority: AMQPAuthority {
            userinfo: AMQPUserInfo {
                username: settings.user.clone(),
                password: password.to_string(),
            },
            host: settings.host.clone(),
            port: settings.port,
        },
        vhost: virtual_host.to_string(),
        query: AMQPQueryString {
            heartbeat: Some(HEARTBEAT),
            ..Default::default()
        },
    };

    let properties = ConnectionProperties::default().with_connection_name(name.into());

    Connection::connect_uri(uri, properties)
        .await
        .map_err(|error| match error.kind() {
            ErrorKind::ProtocolError(e)
                if matches!(
                    e.kind(),
                    AMQPErrorKind::Soft(AMQPSoftError::ACCESSREFUSED)
                ) =>
            {
                ConnectError::Authentication("Invalid username or password".into())
            }
            ErrorKind::ProtocolError(e)
                if matches!(
                    e.kind(),
                    AMQPErrorKind::Hard(AMQPHardError::NOTALLOWED)
                ) =>
            {
                anyhow!("not allowed to use the virtual host {virtual_host:?}").into()
            }
            _ => error.into(),
        })
}

fn soft_error(error: &lapin::Error) -> Option<AMQPSoftError> {
    match error.kind() {
        ErrorKind::ProtocolError(error) => match error.kind() {
            AMQPErrorKind::Soft(error) => Some(error.clone()),
            AMQPErrorKind::Hard(_) => None,
        },
        _ => None,
    }
}
