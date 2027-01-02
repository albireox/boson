/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: message.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Parsing of the messages sent by the hub.

use std::collections::HashMap;

use anyhow::{Context, Result};
use serde_json::Value;

use crate::connection::types::{
    ActorReply, Announcement, Keywords, ReplyCode, is_commander, keyword_values,
};

/// Older versions of boson use these IDs for the commands that the user did not send.
const FIRST_INTERNAL_ID: i64 = 60_000;

/// A line sent by the hub.
#[derive(Debug, PartialEq)]
pub struct Message {
    /// Who sent the command, or `.<actor>` if this is not a reply to a command.
    pub commander: String,
    /// Identifies the command, but only among those of the same commander.
    pub id: u32,
    pub sender: String,
    pub code: ReplyCode,
    /// The keywords as they were received.
    pub body: String,
}

impl Message {
    /// Parses `<commander> <id> <sender> <code> <keywords>`. See
    /// `ASCIIReplyEncoder.encodeSimple` in Tron.
    pub fn parse(line: &str) -> Result<Self> {
        let (commander, rest) = next_word(line);
        let (id, rest) = next_word(rest);
        let (sender, rest) = next_word(rest);
        let id = id.parse().context("invalid command ID")?;

        let mut rest = rest.chars();
        let code = rest.next().context("missing message code")?;
        // CLU uses the same codes, but in Tron they can also be in uppercase.
        let code = ReplyCode::from_clu(&code.to_lowercase().to_string())
            .with_context(|| format!("invalid message code {code:?}"))?;

        Ok(Self {
            commander: commander.to_string(),
            id,
            sender: sender.to_string(),
            code,
            body: rest.as_str().trim().to_string(),
        })
    }

    /// The first value of a keyword, if it is text.
    pub fn text_value(&self, keyword: &str) -> Option<String> {
        match parse_keywords(&self.body).get(keyword)?.first()? {
            Value::String(text) => Some(text.clone()),
            _ => None,
        }
    }
}

/// Unique identifier of a command.
pub fn command_id(commander: &str, id: u32) -> String {
    format!("{commander}/{id}")
}

/// Prefix added by the hub to the sender when it returns the last values of the keywords
/// of an actor.
const KEYS_PREFIX: &str = "keys_";

/// The command to get the last values of some keywords. See `tron/Vocab/keys.py`.
pub fn keywords_command(actor: &str, keywords: &[&str]) -> String {
    format!("keys getFor={actor} {}", keywords.join(" "))
}

/// The command to get the list of users, as `users="<name>",...` and a reply with
/// `user="<name>","<client>","<version>","<platform>","<ip>","<host>"` for each one. After
/// that the hub sends them when they change. See `CmdrDict` in `tron/hub.py`.
pub const USERS_COMMAND: &str = "hub commanders";

/// The command to get the list of actors that are connected, as `Actors="<name>",...`. After
/// that the hub sends it when one connects or disconnects. See `NubDict` in `tron/hub.py`.
pub const ACTORS_COMMAND: &str = "hub actors";

/// Converts messages to the replies used by the rest of boson.
pub struct Decoder {
    /// Our name in the hub.
    name: String,
    /// Commands that are running, by their ID in the hub.
    running: HashMap<i64, RunningCommand>,
}

#[derive(Clone)]
struct RunningCommand {
    commander: String,
    internal: bool,
    /// The actor and the command.
    command: String,
}

impl Decoder {
    pub fn new(name: &str) -> Self {
        Self {
            name: name.to_string(),
            running: HashMap::new(),
        }
    }

    pub fn decode(&mut self, message: Message) -> ActorReply {
        let keywords = parse_keywords(&message.body);

        if message.sender == "cmds"
            && let Some(reply) = self.decode_command_state(&message, &keywords)
        {
            return reply;
        }

        // Messages that are not replies to a command come from .<actor>.
        let is_reply = message.id != 0 && !message.commander.starts_with('.');
        let rejection = rejection(&message);
        ActorReply {
            text: ActorReply::format_text(
                &message.commander,
                &message.sender,
                message.code,
                &message.body,
            ),
            command_id: is_reply.then(|| command_id(&message.commander, message.id)),
            commander_id: is_reply.then_some(message.commander),
            actor: message
                .sender
                .strip_prefix(KEYS_PREFIX)
                .unwrap_or(&message.sender)
                .to_string(),
            sender: message.sender,
            code: message.code,
            internal: false,
            keywords,
            announcement: None,
            rejection,
        }
    }

    /// The hub reports as debug messages when any command starts and ends. Shows them as
    /// such, and with the command, which the hub only includes in the first message. See
    /// `reportQueued` and `reply` in `tron/Hub/Command/Command.py`.
    fn decode_command_state(
        &mut self,
        message: &Message,
        keywords: &Keywords,
    ) -> Option<ActorReply> {
        let mut announcement = None;
        let (code, state, running) = if let Some(values) = keywords.get("CmdQueued") {
            // The other values are the time and the ID that the hub sends to the actor.
            let [xid, _, commander, id, actor, _, command] = values.as_slice() else {
                return None;
            };
            let commander = commander.as_str()?;
            let running = RunningCommand {
                commander: commander.to_string(),
                // boson already shows its own commands when it sends them.
                internal: is_commander(&self.name, commander)
                    || id.as_i64().is_some_and(|id| id >= FIRST_INTERNAL_ID),
                command: format!("{} {}", actor.as_str()?, command.as_str()?),
            };
            self.running.insert(xid.as_i64()?, running.clone());
            announcement =
                id.as_i64()
                    .and_then(|id| u32::try_from(id).ok())
                    .map(|id| Announcement {
                        command_id: command_id(commander, id),
                        actor: actor.as_str().unwrap_or_default().to_string(),
                        command: command.as_str().unwrap_or_default().to_string(),
                    });
            (ReplyCode::Started, "CmdStarted", running)
        } else {
            let [xid, code] = keywords.get("CmdDone")?.as_slice() else {
                return None;
            };
            let running = self.running.remove(&xid.as_i64()?)?;
            (
                ReplyCode::from_clu(code.as_str()?)?,
                "CmdDone",
                running,
            )
        };

        Some(ActorReply {
            sender: message.sender.clone(),
            actor: message.sender.clone(),
            text: format!(
                "{} {state} {}",
                running.commander, running.command
            ),
            commander_id: Some(running.commander),
            // The command finishes with the reply from the actor, not with this.
            command_id: None,
            code,
            internal: running.internal,
            keywords: keywords.clone(),
            announcement,
            rejection: None,
        })
    }
}

/// Why the hub did not send a command to the actor, which is not connected or needs a
/// permission that the user does not have. See `addCommand` in `tron/hub.py`.
fn rejection(message: &Message) -> Option<String> {
    if message.sender != "hub" || !message.code.is_failed() {
        return None;
    }
    message
        .text_value("NoTarget")
        .or_else(|| message.text_value("NoPermission"))
}

/// Splits the first word from the rest of the text.
fn next_word(text: &str) -> (&str, &str) {
    let text = text.trim_start();
    let (word, rest) = text.split_once(char::is_whitespace).unwrap_or((text, ""));
    (word, rest.trim_start())
}

/// Parses `key=value; key=value1,value2; key`. The format is described in
/// `tron/Parsing/keys.py`.
fn parse_keywords(body: &str) -> Keywords {
    let mut keywords = Keywords::new();
    let mut rest = body.trim_start();

    while !rest.is_empty() {
        let end = rest.find(['=', ';']).unwrap_or(rest.len());
        let name = rest[..end].trim();
        let mut more_values = rest[end..].starts_with('=');
        rest = rest.get(end + 1..).unwrap_or_default();

        let mut values = Vec::new();
        while more_values {
            let (value, separator, remaining) = parse_value(rest);
            values.push(value);
            rest = remaining;
            more_values = separator == Some(',');
        }

        if !name.is_empty() {
            keywords.insert(name.to_string(), keyword_values(values));
        }
        rest = rest.trim_start();
    }

    keywords
}

/// Parses a value. Returns also the separator after it, if any, and the remaining text.
fn parse_value(text: &str) -> (Value, Option<char>, &str) {
    let text = text.trim_start();

    let (quoted, rest) = match text.chars().next() {
        Some(quote @ ('"' | '\'')) => {
            let (value, rest) = unquote(&text[1..], quote);
            (Some(Value::String(value)), rest)
        }
        _ => (None, text),
    };

    let end = rest.find([',', ';']).unwrap_or(rest.len());
    let value = quoted.unwrap_or_else(|| convert_value(rest[..end].trim()));
    (
        value,
        rest[end..].chars().next(),
        rest.get(end + 1..).unwrap_or_default(),
    )
}

/// Reads a string until the closing quote. Returns also the text after it.
fn unquote(text: &str, quote: char) -> (String, &str) {
    let mut value = String::new();
    let mut chars = text.char_indices().peekable();

    while let Some((index, char)) = chars.next() {
        if char == quote {
            return (value, &text[index + 1..]);
        }
        // Only quotes and backslashes are escaped.
        if char == '\\'
            && let Some((_, escaped)) = chars.next_if(|(_, c)| *c == '\\' || *c == quote)
        {
            value.push(escaped);
        } else {
            value.push(char);
        }
    }
    (value, "")
}

/// Gives a type to a value without quotes. Follows clu-middleware-tron, which does the
/// same when one of these actors is connected to RabbitMQ.
fn convert_value(text: &str) -> Value {
    match text {
        "" => return Value::Null,
        "T" | "t" => return Value::Bool(true),
        "F" | "f" => return Value::Bool(false),
        _ if text.eq_ignore_ascii_case("none") => return Value::Null,
        _ => {}
    }
    if let Ok(number) = text.parse::<i64>() {
        return number.into();
    }
    match text.parse::<f64>() {
        // JSON does not have NaN or infinity, which become null.
        Ok(number) => number.into(),
        Err(_) => text.into(),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn decode(decoder: &mut Decoder, line: &str) -> ActorReply {
        decoder.decode(Message::parse(line).unwrap())
    }

    #[test]
    fn parses_replies() {
        let mut decoder = Decoder::new("APO.Jose");

        let reply = decode(
            &mut decoder,
            r#"APO.Jose 12 tcc I text="hi; there"; axePos=1.5,T"#,
        );
        assert_eq!(reply.sender, "tcc");
        assert_eq!(reply.code, ReplyCode::Info);
        assert_eq!(reply.commander_id.as_deref(), Some("APO.Jose"));
        assert_eq!(reply.command_id, Some(command_id("APO.Jose", 12)));
        assert_eq!(
            reply.text,
            r#"APO.Jose tcc i text="hi; there"; axePos=1.5,T"#
        );

        let done = decode(&mut decoder, "APO.Jose 12 tcc : ");
        assert_eq!(done.text, "APO.Jose tcc :");
        assert!(done.keywords.is_empty());

        let broadcast = decode(&mut decoder, ".mcp 0 mcp w ffsStatus=01");
        assert_eq!(broadcast.commander_id, None);
        assert_eq!(broadcast.command_id, None);
        assert_eq!(broadcast.text, ".mcp mcp w ffsStatus=01");
    }

    #[test]
    fn finds_rejected_commands() {
        let rejection = |line| decode(&mut Decoder::new("APO.Jose"), line).rejection;
        assert_eq!(
            rejection(r#"APO.Jose 1 hub f NoTarget="the target named foo is not connected""#)
                .as_deref(),
            Some("the target named foo is not connected")
        );
        assert_eq!(
            rejection(r#"APO.Jose 1 hub f NoPermission="not allowed""#).as_deref(),
            Some("not allowed")
        );
        // The actor received these.
        assert_eq!(
            rejection(r#"APO.Jose 1 hub f why="unknown""#),
            None
        );
        assert_eq!(
            rejection(r#"APO.Jose 1 tcc f NoTarget="x""#),
            None
        );
        assert_eq!(
            rejection(r#"APO.Jose 1 hub i NoTarget="x""#),
            None
        );
    }

    #[test]
    fn rejects_invalid_messages() {
        for line in [
            "",
            "APO.Jose",
            "APO.Jose x tcc i",
            "APO.Jose 1 tcc",
            "APO.Jose 1 tcc ? a=1",
            "APO.Jose 1 tcc ñ",
        ] {
            assert!(Message::parse(line).is_err(), "{line:?}");
        }
    }

    #[test]
    fn parses_positioner_status() {
        // As sent by the `status` command of jaeger.
        let body = "positioner_status=932,9.9951,-999,0x6100901,T,F,F,F,04.01.21,3,2,?";
        assert_eq!(
            parse_keywords(body)["positioner_status"],
            [
                json!(932),
                json!(9.9951),
                json!(-999),
                json!("0x6100901"),
                json!(true),
                json!(false),
                json!(false),
                json!(false),
                json!("04.01.21"),
                json!(3),
                json!(2),
                json!("?"),
            ]
        );
    }

    #[test]
    fn parses_keywords() {
        let keywords = parse_keywords(concat!(
            r#"i=42; x=-1.5e3; t=T; f=f; none=None; nan=NaN; empty=; bare; hex=0x1f; "#,
            r#"list=1, "a, b; c=d" ,,three; quoted="5","T"; single='it "is"'; "#,
            r#"escaped="a \"b\" \\ \r"; last="open"#
        ));
        let expected = json!({
            "i": [42],
            "x": [-1500.0],
            "t": [true],
            "f": [false],
            "none": [],
            "nan": [],
            "empty": [],
            "bare": [],
            "hex": ["0x1f"],
            "list": [1, "a, b; c=d", null, "three"],
            "quoted": ["5", "T"],
            "single": ["it \"is\""],
            "escaped": ["a \"b\" \\ \\r"],
            "last": ["open"],
        });
        assert_eq!(serde_json::to_value(keywords).unwrap(), expected);

        assert!(parse_keywords(" ; ;").is_empty());
        // Must not fail with any text, for example with multi-byte characters.
        parse_keywords("ñ=ñ,\"ñ\\");
        parse_keywords("=;=,=\"");
    }

    #[test]
    fn shows_when_commands_start_and_end() {
        let mut decoder = Decoder::new("APO.Jose");
        let queued = |xid: u32, commander: &str, id: u32| {
            format!(
                r#".hub 0 cmds d CmdQueued={xid},1700000000.12,"{commander}",{id},"tcc",7,"track 1,2""#
            )
        };

        let start = decode(&mut decoder, &queued(1, "APO.Other", 3));
        assert_eq!(start.code, ReplyCode::Started);
        assert_eq!(start.text, "APO.Other CmdStarted tcc track 1,2");
        assert_eq!(start.commander_id.as_deref(), Some("APO.Other"));
        assert_eq!(start.command_id, None);
        assert!(!start.internal);
        // With the same ID as the replies.
        let announcement = start.announcement.unwrap();
        assert_eq!(announcement.actor, "tcc");
        assert_eq!(announcement.command, "track 1,2");
        let reply = decode(&mut decoder, "APO.Other 3 tcc i moving");
        assert_eq!(reply.command_id, Some(announcement.command_id));

        let end = decode(&mut decoder, r#".hub 0 cmds d CmdDone=1,"f""#);
        assert_eq!(end.code, ReplyCode::Failed);
        assert_eq!(end.announcement, None);
        assert_eq!(end.text, "APO.Other CmdDone tcc track 1,2");

        // It started before we connected, or we have already seen its end.
        let unknown = decode(&mut decoder, r#".hub 0 cmds d CmdDone=1,"f""#);
        assert_eq!(unknown.code, ReplyCode::Debug);

        // Our own commands, including those sent by an actor to complete them.
        assert!(decode(&mut decoder, &queued(2, "APO.Jose", 3)).internal);
        assert!(decode(&mut decoder, &queued(3, "APO.Jose.hal", 3)).internal);
        assert!(!decode(&mut decoder, &queued(4, "APO.Jose_2", 3)).internal);
        assert!(decode(&mut decoder, &queued(5, "APO.Other", 60_001)).internal);
        assert!(decode(&mut decoder, r#".hub 0 cmds d CmdDone=2,":""#).internal);
    }
}
