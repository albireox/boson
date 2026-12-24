/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: client.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The client used by the application, which survives the individual connections.

use std::collections::{HashMap, VecDeque};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use anyhow::{Context, Result, bail};
use futures_util::StreamExt;
use lapin::Consumer;
use tokio::runtime::Handle;
use tokio::sync::oneshot;
use tokio::task::AbortHandle;
use uuid::Uuid;

use super::message::ActorReply;
use super::session::{ConnectError, ReplyDelivery, Session};
use super::types::{
    CommandResult, ConnectionSettings, ConnectionState, ConnectionStatus, Reply, ReplyCode,
};

/// Replies are sent to the application in batches, at most this often.
const FLUSH_INTERVAL: Duration = Duration::from_millis(200);
/// Delay before each attempt to reconnect, in seconds. The last one is repeated.
const RETRY_DELAYS: [u64; 4] = [1, 2, 5, 10];

/// Notifications sent to the application.
#[derive(Clone, Debug)]
pub enum Event {
    Status(ConnectionStatus),
    Replies(Vec<Reply>),
}

type EventHandler = Box<dyn Fn(Event) + Send + Sync>;

/// A client for the SDSS exchange. Cheap to clone.
#[derive(Clone)]
pub struct Client(Arc<Inner>);

struct Inner {
    runtime: Handle,
    handler: EventHandler,
    connection: Mutex<ConnectionInfo>,
    session: Mutex<Option<Arc<Session>>>,
    pending: Mutex<HashMap<String, oneshot::Sender<CommandResult>>>,
    log: Mutex<ReplyLog>,
}

#[derive(Default)]
struct ConnectionInfo {
    status: ConnectionStatus,
    /// Incremented every time that the user connects or disconnects. Tasks started
    /// before that cannot change the status.
    generation: u64,
    task: Option<AbortHandle>,
}

struct ReplyLog {
    replies: VecDeque<Reply>,
    max_replies: usize,
    next_id: u64,
    /// How many of the last replies have not been sent to the application.
    unsent: usize,
}

impl Client {
    /// Creates a disconnected client. `handler` must not call the client.
    pub fn new(
        runtime: Handle,
        max_replies: usize,
        handler: impl Fn(Event) + Send + Sync + 'static,
    ) -> Self {
        Self(Arc::new(Inner {
            runtime,
            handler: Box::new(handler),
            connection: Mutex::default(),
            session: Mutex::default(),
            pending: Mutex::default(),
            log: Mutex::new(ReplyLog {
                replies: VecDeque::new(),
                max_replies: max_replies.max(1),
                next_id: 1,
                unsent: 0,
            }),
        }))
    }

    pub fn status(&self) -> ConnectionStatus {
        lock(&self.0.connection).status.clone()
    }

    /// The last replies received, oldest first.
    pub fn replies(&self) -> Vec<Reply> {
        lock(&self.0.log).replies.iter().cloned().collect()
    }

    pub fn clear_replies(&self) {
        let mut log = lock(&self.0.log);
        log.replies.clear();
        log.unsent = 0;
    }

    /// Connects to the broker, replacing the current connection. Returns immediately.
    ///
    /// Keeps trying until it connects, and reconnects if the connection is lost, except
    /// if the broker rejects the login. Without a user or password only sets the state
    /// to [`ConnectionState::LoginRequired`].
    pub fn connect(&self, settings: ConnectionSettings, password: Option<String>) {
        let password = password.filter(|p| !p.is_empty() && !settings.user.is_empty());
        let state = match password {
            Some(_) => ConnectionState::Connecting,
            None => ConnectionState::LoginRequired,
        };

        let generation = self.replace_connection(ConnectionStatus::new(state, &settings));

        if let Some(password) = password {
            let client = self.clone();
            let task = self.0.runtime.spawn(async move {
                client.run(generation, settings, password).await;
            });

            let mut connection = lock(&self.0.connection);
            if connection.generation == generation {
                connection.task = Some(task.abort_handle());
            } else {
                task.abort();
            }
        }
    }

    /// Closes the connection and stops trying to reconnect.
    pub fn disconnect(&self) {
        self.replace_connection(ConnectionStatus::default());
    }

    /// Sends a command, in the form `<actor> <command>`, and waits until it is done.
    ///
    /// Only returns an error if the command could not be parsed or there is no
    /// connection. Otherwise the outcome is in the result, and also in the log.
    pub async fn send_command(&self, command: &str) -> Result<CommandResult> {
        let (actor, command_string) = parse_command(command)?;
        let session = lock(&self.0.session)
            .clone()
            .context("boson is not connected")?;

        let command_id = Uuid::new_v4().to_string();
        let commander_id = format!("{}.{actor}", session.name);

        let (sender, receiver) = oneshot::channel();
        lock(&self.0.pending).insert(command_id.clone(), sender);

        // The connection may have been lost before the command was added.
        if lock(&self.0.session).is_none() {
            lock(&self.0.pending).remove(&command_id);
            bail!("boson is not connected");
        }

        self.log_command(
            &command_id,
            actor,
            ReplyCode::Sent,
            format!("{commander_id} CmdSent {actor} {command_string}"),
        );

        if let Err(error) = session
            .publish(actor, command_string, &command_id, &commander_id)
            .await
        {
            self.fail_command(&command_id, actor, &commander_id, error);
        }

        receiver.await.context("the command was abandoned")
    }

    /// Changes the status and discards the current connection.
    fn replace_connection(&self, status: ConnectionStatus) -> u64 {
        let mut connection = lock(&self.0.connection);
        connection.generation += 1;
        if let Some(task) = connection.task.take() {
            task.abort();
        }
        self.drop_session();
        connection.status = status.clone();
        (self.0.handler)(Event::Status(status));
        connection.generation
    }

    /// Changes the status, unless the user has connected or disconnected since the task
    /// that calls this was started.
    fn set_status(
        &self,
        generation: u64,
        status: ConnectionStatus,
        session: Option<Session>,
    ) -> bool {
        let mut connection = lock(&self.0.connection);
        if connection.generation != generation {
            return false;
        }
        match session {
            Some(session) => *lock(&self.0.session) = Some(Arc::new(session)),
            None => self.drop_session(),
        }
        connection.status = status.clone();
        (self.0.handler)(Event::Status(status));
        true
    }

    /// Drops the session, which closes the connection, and fails the running commands
    /// since we will not know how they end.
    fn drop_session(&self) {
        lock(&self.0.session).take();
        for (command_id, sender) in lock(&self.0.pending).drain() {
            let _ = sender.send(CommandResult {
                command_id,
                succeeded: false,
                error: Some("lost the connection while the command was running".into()),
            });
        }
    }

    /// Connects and processes replies until the task is aborted or the login fails.
    async fn run(&self, generation: u64, settings: ConnectionSettings, password: String) {
        let address = format!("{}:{}", settings.host, settings.port);
        let status = |state| ConnectionStatus::new(state, &settings);
        let mut attempt = 0;

        loop {
            log::info!("Connecting to {address} as {}.", settings.user);

            let message = match Session::open(&settings, &password).await {
                Ok((session, consumer)) => {
                    log::info!("Connected to {address} as {}.", session.name);
                    attempt = 0;

                    let commander_prefix = format!("{}.", session.name);
                    let mut connected = status(ConnectionState::Connected);
                    connected.connected_at = Some(now());
                    if !self.set_status(generation, connected, Some(session)) {
                        return;
                    }

                    self.process_replies(consumer, &commander_prefix).await
                }
                Err(ConnectError::Authentication) => {
                    log::error!(
                        "{address} rejected the login of {}.",
                        settings.user
                    );
                    let failed = status(ConnectionState::AuthenticationFailed)
                        .with_message("Invalid username or password");
                    self.set_status(generation, failed, None);
                    return;
                }
                Err(ConnectError::Other(error)) => format!("{error:#}"),
            };

            log::warn!("Connection to {address} failed: {message}");
            let reconnecting = status(ConnectionState::Reconnecting).with_message(message);
            if !self.set_status(generation, reconnecting, None) {
                return;
            }

            let delay = RETRY_DELAYS[attempt.min(RETRY_DELAYS.len() - 1)];
            attempt += 1;
            tokio::time::sleep(Duration::from_secs(delay)).await;
        }
    }

    /// Processes replies until the connection is lost. Returns the reason.
    async fn process_replies(&self, mut consumer: Consumer, commander_prefix: &str) -> String {
        while let Some(delivery) = consumer.next().await {
            let delivery: ReplyDelivery = delivery;
            match delivery {
                Ok(delivery) => match ActorReply::parse(&delivery.properties, &delivery.data) {
                    Ok(reply) => self.handle_reply(reply, commander_prefix),
                    Err(error) => log::warn!(
                        "Ignoring invalid message with routing key {}: {error:#}",
                        delivery.routing_key
                    ),
                },
                Err(error) => return format!("lost the connection: {error}"),
            }
        }
        "the broker stopped sending replies".into()
    }

    fn handle_reply(&self, reply: ActorReply, commander_prefix: &str) {
        let text = reply.text();
        let mine = reply
            .commander_id
            .is_some_and(|id| id.starts_with(commander_prefix));

        self.add_reply(Reply {
            id: 0,
            date: now(),
            sender: reply.sender,
            command_id: reply.command_id.clone(),
            code: reply.code,
            internal: reply.internal,
            mine,
            text,
        });

        if reply.code.is_final()
            && let Some(command_id) = reply.command_id
            && let Some(sender) = lock(&self.0.pending).remove(&command_id)
        {
            let _ = sender.send(CommandResult {
                command_id,
                succeeded: !reply.code.is_failed(),
                error: None,
            });
        }
    }

    /// Fails a command that never got to the actor.
    fn fail_command(&self, command_id: &str, actor: &str, commander_id: &str, error: String) {
        let Some(sender) = lock(&self.0.pending).remove(command_id) else {
            return;
        };
        let message = serde_json::Value::from(error.as_str());
        self.log_command(
            command_id,
            actor,
            ReplyCode::Failed,
            format!("{commander_id} {actor} f error={message}"),
        );
        let _ = sender.send(CommandResult {
            command_id: command_id.to_string(),
            succeeded: false,
            error: Some(error),
        });
    }

    /// Adds to the log a message about one of our commands that comes from boson.
    fn log_command(&self, command_id: &str, actor: &str, code: ReplyCode, text: String) {
        self.add_reply(Reply {
            id: 0,
            date: now(),
            sender: actor.to_string(),
            command_id: Some(command_id.to_string()),
            code,
            internal: false,
            mine: true,
            text,
        });
    }

    /// Adds a reply to the log, assigning its ID, and schedules sending it.
    fn add_reply(&self, reply: Reply) {
        if lock(&self.0.log).push(reply) {
            let client = self.clone();
            self.0.runtime.spawn(async move {
                tokio::time::sleep(FLUSH_INTERVAL).await;
                let replies = lock(&client.0.log).take_unsent();
                if !replies.is_empty() {
                    (client.0.handler)(Event::Replies(replies));
                }
            });
        }
    }
}

impl ReplyLog {
    /// Adds a reply. Returns `true` if it is the first one that has not been sent.
    fn push(&mut self, mut reply: Reply) -> bool {
        reply.id = self.next_id;
        self.next_id += 1;

        if self.replies.len() == self.max_replies {
            self.replies.pop_front();
        }
        self.replies.push_back(reply);
        self.unsent += 1;
        self.unsent == 1
    }

    fn take_unsent(&mut self) -> Vec<Reply> {
        let start = self.replies.len().saturating_sub(self.unsent);
        self.unsent = 0;
        self.replies.range(start..).cloned().collect()
    }
}

/// Splits a command into the actor and the command string.
fn parse_command(command: &str) -> Result<(&str, &str)> {
    let (actor, command_string) = command
        .trim()
        .split_once(char::is_whitespace)
        .context("expected an actor and a command")?;

    // The name is part of the routing key, in which dots and wildcards have a meaning.
    if actor.contains(['.', '*', '#']) {
        bail!("invalid actor name {actor:?}");
    }
    Ok((actor, command_string.trim_start()))
}

fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as i64)
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn reply() -> Reply {
        Reply {
            id: 0,
            date: 0,
            sender: "hal".into(),
            command_id: None,
            code: ReplyCode::Info,
            internal: false,
            mine: false,
            text: String::new(),
        }
    }

    #[test]
    fn parses_commands() {
        assert_eq!(
            parse_command(" hal  goto-field --now ").unwrap(),
            ("hal", "goto-field --now")
        );
        assert!(parse_command("hal").is_err());
        assert!(parse_command("").is_err());
        assert!(parse_command("hal.read status").is_err());
        assert!(parse_command("# status").is_err());
    }

    #[test]
    fn log_is_limited_and_sends_replies_once() {
        let mut log = ReplyLog {
            replies: VecDeque::new(),
            max_replies: 3,
            next_id: 1,
            unsent: 0,
        };
        assert!(log.push(reply()));
        assert!(!log.push(reply()));

        let ids = |replies: Vec<Reply>| replies.iter().map(|r| r.id).collect::<Vec<_>>();
        assert_eq!(ids(log.take_unsent()), [1, 2]);
        assert_eq!(ids(log.take_unsent()), [0u64; 0]);

        for _ in 0..5 {
            log.push(reply());
        }
        assert_eq!(ids(log.take_unsent()), [5, 6, 7]);
        assert_eq!(log.replies.len(), 3);
    }
}
