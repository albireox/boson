/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: message.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Parsing and formatting of CLU messages.

use anyhow::{Context, Result, bail};
use lapin::BasicProperties;
use lapin::types::{AMQPValue, FieldTable, ShortString};
use serde_json::{Map, Value};

use crate::connection::types::{ActorReply, Keywords, ReplyCode, keyword_values};

/// Parses a message following the same rules as `clu.client.AMQPReply`.
pub fn parse_reply(properties: &BasicProperties, data: &[u8]) -> Result<ActorReply> {
    let empty = FieldTable::default();
    let headers = properties.headers().as_ref().unwrap_or(&empty);

    let code = header_string(headers, "message_code").context("missing message_code")?;
    let code =
        ReplyCode::from_clu(&code).with_context(|| format!("invalid message_code {code:?}"))?;

    let command_id = properties
        .correlation_id()
        .as_ref()
        .map(|id| id.as_str().to_string());
    if let Some(header_id) = header_string(headers, "command_id")
        && Some(&header_id) != command_id.as_ref()
    {
        bail!("mismatch between correlation_id={command_id:?} and command_id={header_id:?}");
    }

    let body = if data.is_empty() {
        Map::new()
    } else {
        serde_json::from_slice(data).context("the body is not a JSON object")?
    };

    let sender = header_string(headers, "sender").unwrap_or_else(|| "unknown".into());
    let commander_id = header_string(headers, "commander_id");

    // Broadcasts do not have a commander.
    let commander = commander_id.clone().unwrap_or_else(|| format!(".{sender}"));
    let text = ActorReply::format_text(&commander, &sender, code, &format_body(&body));

    Ok(ActorReply {
        actor: sender.clone(),
        sender,
        commander_id,
        command_id,
        code,
        internal: matches!(
            headers.inner().get("internal"),
            Some(AMQPValue::Boolean(true))
        ),
        keywords: body_to_keywords(body),
        text,
        announcement: None,
        rejection: None,
    })
}

fn body_to_keywords(body: Map<String, Value>) -> Keywords {
    body.into_iter()
        .map(|(name, value)| {
            let values = match value {
                Value::Array(values) => values,
                value => vec![value],
            };
            (name, keyword_values(values))
        })
        .collect()
}

fn header_string(headers: &FieldTable, key: &str) -> Option<String> {
    match headers.inner().get(key)? {
        AMQPValue::LongString(value) => {
            Some(String::from_utf8_lossy(value.as_bytes()).into_owned())
        }
        AMQPValue::ShortString(value) => Some(value.as_str().to_string()),
        // The IDs of legacy actors can be integers.
        AMQPValue::ShortShortInt(value) => Some(value.to_string()),
        AMQPValue::ShortShortUInt(value) => Some(value.to_string()),
        AMQPValue::ShortInt(value) => Some(value.to_string()),
        AMQPValue::ShortUInt(value) => Some(value.to_string()),
        AMQPValue::LongInt(value) => Some(value.to_string()),
        AMQPValue::LongUInt(value) => Some(value.to_string()),
        AMQPValue::LongLongInt(value) => Some(value.to_string()),
        _ => None,
    }
}

/// Formats the body of a message as `key=value; key=value1,value2`.
pub fn format_body(body: &Map<String, Value>) -> String {
    body.iter()
        .map(|(key, value)| match value {
            Value::Array(values) if values.iter().all(|v| !v.is_array() && !v.is_object()) => {
                let values = values.iter().map(Value::to_string).collect::<Vec<_>>();
                format!("{key}={}", values.join(","))
            }
            _ => format!("{key}={value}"),
        })
        .collect::<Vec<_>>()
        .join("; ")
}

/// Properties of the message for a new command. See `AMQPClient.send_command` in CLU.
pub fn command_properties(
    command_id: &str,
    commander_id: &str,
    replies_queue: &str,
) -> Result<BasicProperties> {
    let mut headers = FieldTable::default();
    for (key, value) in [("command_id", command_id), ("commander_id", commander_id)] {
        headers.insert(key.into(), AMQPValue::LongString(value.into()));
    }
    headers.insert("internal".into(), AMQPValue::Boolean(false));
    headers.insert("write_to_log".into(), AMQPValue::Boolean(true));

    Ok(BasicProperties::default()
        .with_content_type("text/json".into())
        .with_headers(headers)
        .with_correlation_id(ShortString::try_new(command_id)?)
        .with_reply_to(ShortString::try_new(replies_queue)?))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn properties(headers: &[(&str, AMQPValue)]) -> BasicProperties {
        let mut table = FieldTable::default();
        for (key, value) in headers {
            table.insert((*key).into(), value.clone());
        }
        BasicProperties::default().with_headers(table)
    }

    fn string(value: &str) -> AMQPValue {
        AMQPValue::LongString(value.into())
    }

    #[test]
    fn parses_command_reply() {
        let props = properties(&[
            ("message_code", string("i")),
            ("sender", string("hal")),
            ("commander_id", string("me-1234.hal")),
            ("command_id", string("abc")),
            ("internal", AMQPValue::Boolean(true)),
        ])
        .with_correlation_id("abc".into());

        let reply = parse_reply(&props, br#"{"text": "hi", "n": [1, 2.5, "a"]}"#).unwrap();

        assert_eq!(reply.command_id.as_deref(), Some("abc"));
        assert!(reply.internal);
        assert_eq!(
            reply.text,
            r#"me-1234.hal hal i text="hi"; n=1,2.5,"a""#
        );
        assert_eq!(
            serde_json::to_value(reply.keywords).unwrap(),
            json!({"text": ["hi"], "n": [1, 2.5, "a"]})
        );
    }

    #[test]
    fn parses_broadcast() {
        let props = properties(&[
            ("message_code", string(">")),
            ("sender", string("hal")),
            ("commander_id", AMQPValue::Void),
            ("command_id", AMQPValue::Void),
        ]);

        let reply = parse_reply(&props, b"{}").unwrap();
        assert_eq!(reply.command_id, None);
        assert_eq!(reply.text, ".hal hal >");
    }

    #[test]
    fn rejects_invalid_messages() {
        let no_code = properties(&[("sender", string("hal"))]);
        assert!(parse_reply(&no_code, b"{}").is_err());

        let valid = properties(&[("message_code", string("i"))]);
        assert!(parse_reply(&valid, b"{}").is_ok());
        assert!(parse_reply(&valid, b"not json").is_err());

        let mismatch = properties(&[("message_code", string("i")), ("command_id", string("one"))])
            .with_correlation_id("two".into());
        assert!(parse_reply(&mismatch, b"{}").is_err());
    }

    #[test]
    fn keyword_values_are_always_lists() {
        let Value::Object(body) = json!({"a": 1, "b": [1], "c": null, "d": [], "e": {"f": 1}})
        else {
            unreachable!()
        };
        assert_eq!(
            serde_json::to_value(body_to_keywords(body)).unwrap(),
            json!({"a": [1], "b": [1], "c": [], "d": [], "e": [{"f": 1}]})
        );
    }

    #[test]
    fn formats_nested_values_as_json() {
        let Value::Object(body) = json!({"a": {"b": 1}, "c": [[1], 2], "d": null, "e": true})
        else {
            unreachable!()
        };
        assert_eq!(
            format_body(&body),
            r#"a={"b":1}; c=[[1],2]; d=null; e=true"#
        );
    }
}
