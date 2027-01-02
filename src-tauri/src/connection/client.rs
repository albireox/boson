/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: client.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The client used by the application, which survives the individual connections.

use std::collections::{BTreeMap, HashMap, VecDeque};
use std::path::PathBuf;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use anyhow::{Context, Result, bail};
use serde_json::Value;
use tokio::runtime::Handle;
use tokio::sync::oneshot;
use tokio::task::AbortHandle;
use tokio::time::Instant;

use super::exposures::{self, ExposureTracker};
use super::fvc::FvcTracker;
use super::keywords::{Keyword, KeywordChanges, KeywordTracker, split_name};
use super::session::{ConnectError, Replies, SendError, Session};
use super::session_log::{SessionLog, Snapshot};
use super::types::{
    ActorReply, Announcement, CommandResult, ConnectionSettings, ConnectionState, ConnectionStatus,
    Keywords, Reply, ReplyCode, is_commander,
};

/// Replies are sent to the application in batches, at most this often. The first one after
/// a pause is sent immediately.
const FLUSH_INTERVAL: Duration = Duration::from_millis(50);
/// Delay before each attempt to reconnect, in seconds. The last one is repeated.
const RETRY_DELAYS: [u64; 4] = [1, 2, 5, 10];

/// Notifications sent to the application.
#[derive(Clone, Debug)]
pub enum Event {
    Status(ConnectionStatus),
    Replies(Vec<Reply>),
    /// New values of the keywords that the application watches.
    Keywords(Vec<Keyword>),
}

type EventHandler = Box<dyn Fn(Event) + Send + Sync>;

/// A connection to try if the one that the user asked for fails.
pub struct Alternative {
    pub settings: ConnectionSettings,
    pub password: String,
    /// Shown with the status, to explain why this connection is used.
    pub message: String,
    /// Called when the connection works, before using it. If it returns `false` the
    /// connection is discarded. It must not call the client.
    pub accept: Box<dyn FnOnce() -> bool + Send>,
}

/// Gets the alternatives, only when they are needed. It can block.
pub type GetAlternatives = Box<dyn FnOnce() -> Vec<Alternative> + Send>;

/// A client for any type of server. Cheap to clone.
#[derive(Clone)]
pub struct Client(Arc<Inner>);

struct Inner {
    runtime: Handle,
    handler: EventHandler,
    connection: Mutex<ConnectionInfo>,
    session: Mutex<Option<Arc<Session>>>,
    pending: Mutex<HashMap<String, PendingCommand>>,
    log: Mutex<ReplyLog>,
    keywords: Mutex<KeywordTracker>,
    exposures: Mutex<ExposureTracker>,
    fvc: Mutex<FvcTracker>,
    actors: Mutex<ActorsByObservatory>,
}

/// The names of the actors of each observatory.
pub type ActorsByObservatory = HashMap<String, Vec<String>>;

/// A command that has been sent and is still running.
struct PendingCommand {
    sender: oneshot::Sender<CommandResult>,
    internal: bool,
}

#[derive(Default)]
struct ConnectionInfo {
    status: ConnectionStatus,
    server: Option<Server>,
    /// Incremented every time that the user connects or disconnects. Tasks started
    /// before that cannot change the status.
    generation: u64,
    /// The generation for which the session log was started.
    recorded: Option<u64>,
    task: Option<AbortHandle>,
}

/// The last server: its observatory, host, and port. The tunnels to both observatories can
/// use the same port.
type Server = (String, String, u16);

struct ReplyLog {
    replies: VecDeque<Reply>,
    max_replies: usize,
    next_id: u64,
    /// How many of the last replies have not been sent to the application.
    unsent: usize,
    /// When the next batch can be sent.
    next_flush: Instant,
    /// Not affected by the limit, or by clearing the replies.
    session: SessionLog,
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
                next_flush: Instant::now(),
                session: SessionLog::default(),
            }),
            keywords: Mutex::default(),
            exposures: Mutex::default(),
            fvc: Mutex::default(),
            actors: Mutex::default(),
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

    /// Records all the replies in a temporary file in this directory, from the next time that
    /// the user connects.
    pub fn record_in(&self, directory: PathBuf) {
        lock(&self.0.log).session.set_directory(directory);
    }

    /// Sets the actors of each observatory. The keywords of those that are only in other
    /// observatories are not requested to the server.
    pub fn set_actors(&self, actors: ActorsByObservatory) {
        *lock(&self.0.actors) = actors;
    }

    /// All the replies since the connection was opened, even if they have been cleared.
    /// Those from before the connection was lost are included if boson reconnected by itself.
    pub fn session_log(&self) -> Result<Snapshot> {
        lock(&self.0.log).session.snapshot()
    }

    /// Connects to the server, replacing the current connection. Returns immediately.
    ///
    /// Keeps trying until it connects, and reconnects if the connection is lost, except
    /// if the server rejects the login. Without a user or password only sets the state
    /// to [`ConnectionState::LoginRequired`].
    pub fn connect(&self, settings: ConnectionSettings, password: Option<String>) {
        self.connect_or(settings, password, Box::new(Vec::new));
    }

    /// As [`Self::connect`], but if the connection fails tries the alternatives, and uses
    /// the first one that works. This is only done until boson connects for the first time:
    /// if the connection is lost later it never changes to a different server.
    pub fn connect_or(
        &self,
        settings: ConnectionSettings,
        password: Option<String>,
        alternatives: GetAlternatives,
    ) {
        let password = password.filter(|p| !p.is_empty() && !settings.user.is_empty());
        let state = match password {
            Some(_) => ConnectionState::Connecting,
            None => ConnectionState::LoginRequired,
        };

        let generation = self.replace_connection(ConnectionStatus::new(state, &settings));

        self.set_server(&mut lock(&self.0.connection), &settings);

        if let Some(password) = password {
            let client = self.clone();
            let task = self.0.runtime.spawn(async move {
                client
                    .run(generation, settings, password, alternatives)
                    .await;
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

    /// Notifies the application of the changes in some keywords, `<actor>.<keyword>`.
    /// Returns the values that are already known. If there are others in the server they
    /// are requested, and arrive as changes, except for the actors that do not exist at this
    /// observatory: the hub would send an error to all the users.
    ///
    /// It has to be called again when the connection changes.
    pub fn watch_keywords(&self, names: &[String]) -> Vec<Keyword> {
        let known = lock(&self.0.keywords).watch(names);

        // All from the same connection.
        let (connected_at, observatory, session) = {
            let connection = lock(&self.0.connection);
            let status = &connection.status;
            (
                status.connected_at,
                status.observatory.clone(),
                lock(&self.0.session).clone(),
            )
        };
        if let (Some(connected_at), Some(session)) = (connected_at, session) {
            let is_current = |name: &str| {
                known
                    .iter()
                    .any(|keyword| keyword.name == name && keyword.is_known_since(connected_at))
            };

            let mut missing: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
            for name in names.iter().filter(|name| !is_current(name)) {
                match split_name(name) {
                    // They are created by boson.
                    Some((exposures::ACTOR, _)) => {}
                    Some((actor, keyword)) => missing.entry(actor).or_default().push(keyword),
                    None => log::warn!("Ignoring invalid keyword {name:?}."),
                }
            }

            {
                let actors = lock(&self.0.actors);
                missing.retain(|actor, _| !is_elsewhere(&actors, &observatory, actor));
            }

            for (actor, keywords) in missing {
                if let Some(command) = session.keywords_command(actor, &keywords) {
                    let client = self.clone();
                    self.0.runtime.spawn(async move {
                        // It fails if the actor is not connected.
                        let _ = client.send_command(&command, true).await;
                    });
                }
            }
        }

        known
    }

    /// The last value of a keyword, if it is known. It does not request it to the server.
    pub fn keyword(&self, name: &str) -> Option<Keyword> {
        lock(&self.0.keywords).last(name)
    }

    /// All the values received of a keyword, if it is one of those for which they are
    /// kept.
    pub fn keyword_history(&self, name: &str) -> Vec<Keyword> {
        lock(&self.0.keywords).history(name)
    }

    /// The last values of all the keywords received after an identifier. Unlike
    /// [`Self::watch_keywords`] it does not request anything to the server.
    pub fn keyword_changes(&self, since: u64) -> KeywordChanges {
        lock(&self.0.keywords).changes(since)
    }

    /// Sends a command, in the form `<actor> <command>`, and waits until it is done.
    /// Internal commands are those that the user did not send. They are marked as such in
    /// the log.
    ///
    /// Only returns an error if the command could not be parsed or there is no
    /// connection. Otherwise the outcome is in the result, and also in the log.
    pub async fn send_command(&self, command: &str, internal: bool) -> Result<CommandResult> {
        let (actor, command_string) = parse_command(command)?;
        let session = lock(&self.0.session)
            .clone()
            .context("boson is not connected")?;

        let (commander_id, command_id) = session.new_command(actor);

        let (sender, receiver) = oneshot::channel();
        lock(&self.0.pending).insert(
            command_id.clone(),
            PendingCommand { sender, internal },
        );

        // The connection may have been lost before the command was added.
        if lock(&self.0.session).is_none() {
            lock(&self.0.pending).remove(&command_id);
            bail!("boson is not connected");
        }

        self.log_command(
            &command_id,
            actor,
            ReplyCode::Sent,
            internal,
            Keywords::new(),
            format!("{commander_id} CmdSent {actor} {command_string}"),
        );

        // Before the actor can reply.
        let announcement = Announcement {
            command_id: command_id.clone(),
            actor: actor.to_string(),
            command: command_string.to_string(),
        };
        lock(&self.0.exposures).add_command(&announcement);
        lock(&self.0.fvc).add_command(&announcement);

        if let Err(error) = session
            .send(actor, command_string, &command_id, &commander_id)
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

    /// Keeps the keywords only if this is the same server.
    fn set_server(&self, connection: &mut ConnectionInfo, settings: &ConnectionSettings) {
        let server = Some((
            settings.observatory.clone(),
            settings.host.clone(),
            settings.port,
        ));
        if connection.server != server {
            connection.server = server;
            lock(&self.0.keywords).clear();
        }
    }

    /// Changes to the server of an alternative, if it is still wanted.
    fn accept(
        &self,
        generation: u64,
        settings: &ConnectionSettings,
        accept: impl FnOnce() -> bool,
    ) -> bool {
        let mut connection = lock(&self.0.connection);
        if connection.generation != generation || !accept() {
            return false;
        }
        self.set_server(&mut connection, settings);
        true
    }

    /// Tries the alternatives in order, and returns the first one that works. Those that
    /// reject the login are removed, to not repeat it.
    async fn open_alternative(
        &self,
        generation: u64,
        alternatives: &mut Vec<Alternative>,
    ) -> Option<(Alternative, Session, Replies)> {
        let mut index = 0;
        while let Some(Alternative {
            settings, password, ..
        }) = alternatives.get(index)
        {
            let ConnectionSettings {
                observatory,
                host,
                port,
                ..
            } = settings;
            log::info!("Trying {observatory} in {host}:{port}.");
            match Session::open(settings, password).await {
                Ok((session, replies)) => {
                    let mut alternative = alternatives.remove(index);
                    let accept = std::mem::replace(&mut alternative.accept, Box::new(|| false));
                    if self.accept(generation, &alternative.settings, accept) {
                        return Some((alternative, session, replies));
                    }
                }
                Err(ConnectError::Authentication(reason)) => {
                    log::warn!("{observatory} in {host}:{port} rejected the login: {reason}");
                    alternatives.remove(index);
                }
                Err(ConnectError::Other(error)) => {
                    log::warn!("{observatory} in {host}:{port} failed: {error:#}");
                    index += 1;
                }
            }
        }
        None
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
            Some(session) => {
                // Not when reconnecting.
                if connection.recorded != Some(generation) {
                    connection.recorded = Some(generation);
                    let mut log = lock(&self.0.log);
                    log.session.start(&status.observatory, now());
                }
                lock(&self.0.exposures).reset();
                *lock(&self.0.session) = Some(Arc::new(session));
            }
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
        for (command_id, PendingCommand { sender, .. }) in lock(&self.0.pending).drain() {
            let _ = sender.send(CommandResult {
                command_id,
                succeeded: false,
                error: Some("lost the connection while the command was running".into()),
                rejected: false,
            });
        }
    }

    /// Connects and processes replies until the task is aborted or the login fails.
    async fn run(
        &self,
        generation: u64,
        mut settings: ConnectionSettings,
        mut password: String,
        get_alternatives: GetAlternatives,
    ) {
        let mut attempt = 0;
        let mut get_alternatives = Some(get_alternatives);
        let mut alternatives = Vec::new();
        let mut has_connected = false;

        loop {
            let address = format!("{}:{}", settings.host, settings.port);
            log::info!("Connecting to {address} as {}.", settings.user);

            let mut result = Session::open(&settings, &password).await;
            let mut notice = None;
            if let (Err(error), false) = (&result, has_connected) {
                log::warn!("Connection to {address} failed: {error}");
                if let Some(get) = get_alternatives.take() {
                    alternatives = tokio::task::spawn_blocking(get).await.unwrap_or_default();
                }
                if let Some((alternative, session, replies)) =
                    self.open_alternative(generation, &mut alternatives).await
                {
                    settings = alternative.settings;
                    password = alternative.password;
                    notice = Some(alternative.message);
                    result = Ok((session, replies));
                }
            }

            let address = format!("{}:{}", settings.host, settings.port);
            let status = |state| ConnectionStatus::new(state, &settings);
            let message = match result {
                Ok((session, replies)) => {
                    log::info!("Connected to {address} as {}.", session.name());
                    attempt = 0;
                    has_connected = true;

                    let name = session.name().to_string();
                    let list_commands = session.list_commands();
                    let mut connected = status(ConnectionState::Connected);
                    connected.user = session.user(&settings).to_string();
                    connected.connected_at = Some(now());
                    connected.message = notice;
                    if !self.set_status(generation, connected, Some(session)) {
                        return;
                    }

                    for command in list_commands {
                        let client = self.clone();
                        tokio::spawn(async move {
                            let _ = client.send_command(command, true).await;
                        });
                    }

                    self.process_replies(replies, &name).await
                }
                Err(ConnectError::Authentication(reason)) => {
                    log::error!(
                        "{address} rejected the login of {}: {reason}",
                        settings.user
                    );
                    let failed = status(ConnectionState::AuthenticationFailed).with_message(reason);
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
    async fn process_replies(&self, mut replies: Replies, name: &str) -> String {
        loop {
            match replies.next().await {
                Ok(reply) => self.handle_reply(reply, name),
                Err(reason) => return reason,
            }
        }
    }

    fn handle_reply(&self, reply: ActorReply, name: &str) {
        let date = now();
        let created_keywords = {
            let mut exposures = lock(&self.0.exposures);
            let mut fvc = lock(&self.0.fvc);
            if let Some(command) = &reply.announcement {
                exposures.add_command(command);
                fvc.add_command(command);
            }
            let mut created = exposures.add_reply(&reply);
            created.extend(fvc.add_reply(&reply));
            created
        };
        {
            let mut keywords = lock(&self.0.keywords);
            keywords.add(&reply, date);
            if !created_keywords.is_empty() {
                keywords.add(&exposures::create_reply(created_keywords), date);
            }
        }

        let is_internal_command = reply.command_id.as_ref().is_some_and(|command_id| {
            lock(&self.0.pending)
                .get(command_id)
                .is_some_and(|command| command.internal)
        });

        self.add_reply(Reply {
            id: 0,
            date,
            sender: reply.sender,
            commander: reply.commander_id.clone(),
            command_id: reply.command_id.clone(),
            code: reply.code,
            internal: reply.internal || is_internal_command,
            mine: reply
                .commander_id
                .is_some_and(|commander_id| is_commander(name, &commander_id)),
            keywords: reply.keywords,
            text: reply.text,
        });

        if reply.code.is_final()
            && let Some(command_id) = reply.command_id
            && let Some(command) = lock(&self.0.pending).remove(&command_id)
        {
            let _ = command.sender.send(CommandResult {
                command_id,
                succeeded: !reply.code.is_failed(),
                rejected: reply.rejection.is_some(),
                error: reply.rejection,
            });
        }
    }

    /// Fails a command that could not be sent.
    fn fail_command(&self, command_id: &str, actor: &str, commander_id: &str, error: SendError) {
        let (error, rejected) = match error {
            SendError::Rejected(error) => (error, true),
            SendError::Unknown(error) => (error, false),
        };
        let Some(command) = lock(&self.0.pending).remove(command_id) else {
            return;
        };
        let message = Value::from(error.as_str());
        self.log_command(
            command_id,
            actor,
            ReplyCode::Failed,
            command.internal,
            Keywords::from([("error".into(), vec![message.clone()])]),
            format!("{commander_id} {actor} f error={message}"),
        );
        let _ = command.sender.send(CommandResult {
            command_id: command_id.to_string(),
            succeeded: false,
            error: Some(error),
            rejected,
        });
    }

    /// Adds to the log a message about one of our commands that comes from boson.
    fn log_command(
        &self,
        command_id: &str,
        actor: &str,
        code: ReplyCode,
        internal: bool,
        keywords: Keywords,
        text: String,
    ) {
        self.add_reply(Reply {
            id: 0,
            date: now(),
            sender: actor.to_string(),
            commander: None,
            command_id: Some(command_id.to_string()),
            code,
            internal,
            mine: true,
            keywords,
            text,
        });
    }

    /// Adds a reply to the log, assigning its ID, and schedules sending it.
    fn add_reply(&self, reply: Reply) {
        let mut log = lock(&self.0.log);
        if log.push(reply) {
            let next_flush = log.next_flush;
            let client = self.clone();
            self.0.runtime.spawn(async move {
                tokio::time::sleep_until(next_flush).await;
                let replies = lock(&client.0.log).take_unsent();
                if !replies.is_empty() {
                    (client.0.handler)(Event::Replies(replies));
                }
                let keywords = lock(&client.0.keywords).take_unsent();
                if !keywords.is_empty() {
                    (client.0.handler)(Event::Keywords(keywords));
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
        self.session.add(&reply);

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
        self.next_flush = Instant::now() + FLUSH_INTERVAL;
        self.replies.range(start..).cloned().collect()
    }
}

/// Whether an actor only exists at other observatories. It is `false` if it is not in any of
/// the lists, such as the hub, or if there is not a list for this observatory.
fn is_elsewhere(actors: &ActorsByObservatory, observatory: &str, actor: &str) -> bool {
    let has_actor = |names: &Vec<String>| names.iter().any(|name| name == actor);
    actors
        .iter()
        .find(|(name, _)| name.eq_ignore_ascii_case(observatory))
        .is_some_and(|(_, here)| !has_actor(here) && actors.values().any(has_actor))
}

/// Splits a command into the actor and the command string.
fn parse_command(command: &str) -> Result<(&str, &str)> {
    let (actor, command_string) = command
        .trim()
        .split_once(char::is_whitespace)
        .context("expected an actor and a command")?;

    // In RabbitMQ the name is part of the routing key, in which dots and wildcards have a
    // meaning.
    if actor.contains(['.', '*', '#']) {
        bail!("invalid actor name {actor:?}");
    }
    // In Tron it would be a different command.
    if command_string.contains(['\r', '\n']) {
        bail!("the command has more than one line");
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
            commander: None,
            command_id: None,
            code: ReplyCode::Info,
            internal: false,
            mine: false,
            keywords: Keywords::new(),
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
        assert!(parse_command("tcc status\r\ntcc init").is_err());
    }

    #[test]
    fn finds_actors_of_other_observatories() {
        let defaults: Value = serde_json::from_str(include_str!("../defaults.json")).unwrap();
        let actors = serde_json::from_value(defaults["actors"].clone()).unwrap();
        let is_elsewhere = |observatory, actor| is_elsewhere(&actors, observatory, actor);

        for actor in ["apo", "boss", "mcp", "tcc"] {
            assert!(is_elsewhere("LCO", actor), "{actor}");
            assert!(!is_elsewhere("APO", actor), "{actor}");
        }
        for actor in ["lcolamps", "lcotcc", "yao"] {
            assert!(is_elsewhere("APO", actor), "{actor}");
            assert!(!is_elsewhere("lco", actor), "{actor}");
        }
        // In both, or not in the lists.
        for actor in ["hal", "jaeger", "hub", "msg", "other"] {
            assert!(!is_elsewhere("APO", actor), "{actor}");
            assert!(!is_elsewhere("LCO", actor), "{actor}");
        }
        // Without a list it is not known.
        assert!(!is_elsewhere("", "yao"));
    }

    #[test]
    fn log_is_limited_and_sends_replies_once() {
        let mut log = ReplyLog {
            replies: VecDeque::new(),
            max_replies: 3,
            next_id: 1,
            unsent: 0,
            next_flush: Instant::now(),
            session: SessionLog::default(),
        };
        let start = Instant::now();
        assert!(log.push(reply()));
        assert!(!log.push(reply()));

        let ids = |replies: Vec<Reply>| replies.iter().map(|r| r.id).collect::<Vec<_>>();
        assert!(log.next_flush <= start);
        assert_eq!(ids(log.take_unsent()), [1, 2]);
        // The next ones have to wait.
        assert!(log.next_flush >= start + FLUSH_INTERVAL);
        assert_eq!(ids(log.take_unsent()), [0u64; 0]);

        for _ in 0..5 {
            log.push(reply());
        }
        assert_eq!(ids(log.take_unsent()), [5, 6, 7]);
        assert_eq!(log.replies.len(), 3);
    }
}
