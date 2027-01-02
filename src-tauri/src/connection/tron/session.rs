/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: session.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! A single connection to the hub.

use std::sync::atomic::{AtomicU32, Ordering};
use std::time::Duration;

use anyhow::{Context, Result, anyhow, bail};
use sha1::{Digest, Sha1};
use socket2::{SockRef, TcpKeepalive};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::TcpStream;
use tokio::net::tcp::{OwnedReadHalf, OwnedWriteHalf};
use tokio::sync::Mutex;
use tokio::time::timeout;

use super::message::{Decoder, Message, command_id};
use crate::connection::session::{ConnectError, SendError};
use crate::connection::types::{ActorReply, ConnectionSettings};

/// Time to wait for the TCP connection and login.
const CONNECT_TIMEOUT: Duration = Duration::from_secs(10);
/// Time to wait for a command to be sent.
const SEND_TIMEOUT: Duration = Duration::from_secs(10);
/// The protocol does not have heartbeats, so rely on TCP to detect a dead link. This is
/// the time without receiving anything after which it is checked, and between checks.
const KEEPALIVE: Duration = Duration::from_secs(10);
/// Failed checks after which the connection is considered lost.
const KEEPALIVE_RETRIES: u32 = 2;

/// Command IDs are lower than this. Older versions of boson hide the commands with
/// higher ones.
const MAX_ID: u32 = 60_000;

/// Used for the ID of the next command. It is not reset when connecting again, so that
/// the IDs are unique in the log.
static NEXT_ID: AtomicU32 = AtomicU32::new(0);

pub struct Session {
    /// Missing if sending a command failed, since part of it may have been sent.
    writer: Mutex<Option<OwnedWriteHalf>>,
    /// Name assigned by the hub, `<program>.<user>`.
    pub name: String,
}

/// The replies of all the actors.
pub struct Replies {
    lines: Lines,
    decoder: Decoder,
}

impl Session {
    pub async fn open(
        settings: &ConnectionSettings,
        program: &str,
        password: &str,
    ) -> Result<(Self, Replies), ConnectError> {
        timeout(
            CONNECT_TIMEOUT,
            Self::connect(settings, program, password),
        )
        .await
        .map_err(|_| anyhow!("timed out connecting to the hub"))?
    }

    async fn connect(
        settings: &ConnectionSettings,
        program: &str,
        password: &str,
    ) -> Result<(Self, Replies), ConnectError> {
        let stream = TcpStream::connect((settings.host.as_str(), settings.port)).await?;
        let keepalive = TcpKeepalive::new()
            .with_time(KEEPALIVE)
            .with_interval(KEEPALIVE)
            .with_retries(KEEPALIVE_RETRIES);
        SockRef::from(&stream).set_tcp_keepalive(&keepalive)?;
        stream.set_nodelay(true)?;

        let (reader, mut writer) = stream.into_split();
        let mut lines = Lines(BufReader::new(reader));

        // The password is not sent, only its hash with a text that the hub chooses. See
        // `tron/Hub/Nub/NubAuth.py`.
        let reply = authenticate(&mut writer, &mut lines, "knockKnock").await?;
        let nonce = reply
            .text_value("nonce")
            .context("the hub did not start the login")?;
        let hash = Sha1::digest(format!("{nonce}{password}"))
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect::<String>();

        let login = format!(
            "login program={} password=\"{hash}\" username={} type=\"boson\" version=\"{}\" \
             platform=\"{}-{}\"",
            quote(&program.to_uppercase()),
            quote(&settings.user),
            env!("CARGO_PKG_VERSION"),
            std::env::consts::OS,
            std::env::consts::ARCH,
        );
        let reply = authenticate(&mut writer, &mut lines, &login).await?;

        // The hub changes the user if it is not valid or there is another one.
        let name = reply
            .text_value("cmdrID")
            .context("the hub did not return the name of the user")?;

        let decoder = Decoder::new(&name);
        Ok((
            Self {
                writer: Mutex::new(Some(writer)),
                name,
            },
            Replies { lines, decoder },
        ))
    }

    pub fn new_command(&self) -> (String, String) {
        let id = NEXT_ID.fetch_add(1, Ordering::Relaxed) % (MAX_ID - 1) + 1;
        (self.name.clone(), command_id(&self.name, id))
    }

    /// Sends a command. If the actor is not connected the hub replies that it failed.
    pub async fn send(
        &self,
        actor: &str,
        command_string: &str,
        command_id: &str,
    ) -> Result<(), SendError> {
        // The hub does not reply to the command if the name is not valid. See
        // `ASCIICmdDecoder` in Tron.
        let is_valid = actor.starts_with(|c: char| c.is_ascii_alphabetic() || c == '_')
            && actor.chars().all(|c| c.is_ascii_alphanumeric() || c == '_');
        if !is_valid {
            return Err(SendError::Rejected(format!(
                "invalid actor name {actor:?}"
            )));
        }

        let (_, id) = command_id
            .rsplit_once('/')
            .ok_or_else(|| SendError::Rejected("invalid command ID".into()))?;

        let mut writer = self.writer.lock().await;
        let mut open = writer
            .take()
            .ok_or_else(|| SendError::Rejected("lost the connection".into()))?;
        match timeout(
            SEND_TIMEOUT,
            write_command(&mut open, id, actor, command_string),
        )
        .await
        {
            Ok(Ok(())) => {
                *writer = Some(open);
                Ok(())
            }
            Ok(Err(error)) => Err(SendError::Unknown(format!(
                "failed sending the command: {error}"
            ))),
            Err(_) => Err(SendError::Unknown(
                "the hub is not responding".into(),
            )),
        }
    }
}

impl Replies {
    pub async fn next(&mut self) -> Result<ActorReply, String> {
        loop {
            let line = self
                .lines
                .next()
                .await
                .map_err(|error| format!("lost the connection: {error:#}"))?;
            match Message::parse(&line) {
                Ok(message) => return Ok(self.decoder.decode(message)),
                Err(error) => log::warn!("Ignoring invalid message {line:?}: {error:#}"),
            }
        }
    }
}

/// Sends one of the login commands and returns its reply. Until we log in the hub does
/// not send the replies to other clients.
async fn authenticate(
    writer: &mut OwnedWriteHalf,
    lines: &mut Lines,
    command: &str,
) -> Result<Message, ConnectError> {
    write_command(writer, "1", "auth", command).await?;

    loop {
        let message = Message::parse(&lines.next().await?)?;
        if message.sender != "auth" || !message.code.is_final() {
            continue;
        }
        if !message.code.is_failed() {
            return Ok(message);
        }
        let reason = message
            .text_value("why")
            .unwrap_or_else(|| "unknown reason".into());
        // The others are not solved with a different user or password.
        return Err(match reason.as_str() {
            "incorrect password" => ConnectError::Authentication("Invalid password".into()),
            "unknown program" => ConnectError::Authentication("Unknown program".into()),
            _ => anyhow!("the hub rejected the login: {reason}").into(),
        });
    }
}

async fn write_command(
    writer: &mut OwnedWriteHalf,
    id: &str,
    actor: &str,
    command: &str,
) -> std::io::Result<()> {
    writer
        .write_all(format!("{id} {actor} {command}\r\n").as_bytes())
        .await
}

fn quote(text: &str) -> String {
    format!(
        "\"{}\"",
        text.replace('\\', "\\\\").replace('"', "\\\"")
    )
}

struct Lines(BufReader<OwnedReadHalf>);

impl Lines {
    /// The next line that is not empty. The hub ends them with a carriage return, but
    /// also accept a new line.
    async fn next(&mut self) -> Result<String> {
        let mut line = Vec::new();
        loop {
            let available = self.0.fill_buf().await?;
            if available.is_empty() {
                bail!("the hub closed the connection");
            }
            let end = available
                .iter()
                .position(|byte| matches!(byte, b'\r' | b'\n'));
            line.extend_from_slice(&available[..end.unwrap_or(available.len())]);
            let used = end.map_or(available.len(), |end| end + 1);
            self.0.consume(used);

            if end.is_some() {
                if !line.trim_ascii().is_empty() {
                    return Ok(String::from_utf8_lossy(&line).into_owned());
                }
                line.clear();
            }
        }
    }
}
