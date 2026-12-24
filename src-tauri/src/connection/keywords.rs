/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: keywords.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The values of the keywords sent by the actors.

use std::collections::{HashMap, HashSet, VecDeque};

use serde::Serialize;
use serde_json::Value;

use super::types::{ActorReply, ReplyCode};

/// Keywords for which all the values are kept, and not only the last one, and how many.
const WITH_HISTORY: [(&str, usize); 7] = [
    ("boss.SP1B2CCDTempRead", MAX_HISTORY),
    ("boss.SP1R0CCDTempRead", MAX_HISTORY),
    ("boss.SP1SecondaryDewarPress", MAX_HISTORY),
    // One for each user. The hub sends all of them again each time that one changes.
    ("hub.user", 500),
    ("jaeger.configuration_snapshot", MAX_HISTORY),
    ("jaeger.snapshot", MAX_HISTORY),
    ("msg.msg", MAX_HISTORY),
];
/// Values kept for most of those keywords.
const MAX_HISTORY: usize = 20_000;

/// A keyword sent to the front-end.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Keyword {
    /// Increases with each value that is received, for any keyword.
    pub id: u64,
    /// UNIX time, in milliseconds, at which it was received.
    pub date: i64,
    /// `<actor>.<keyword>`.
    pub name: String,
    pub values: Vec<Value>,
    /// Who sent the command that this replies to, if any.
    pub commander: Option<String>,
    pub code: ReplyCode,
}

/// Keeps the values of the keywords, and which ones have to be sent to the application.
#[derive(Default)]
pub struct KeywordTracker {
    last: HashMap<String, Keyword>,
    history: HashMap<String, VecDeque<Keyword>>,
    watched: HashSet<String>,
    /// Values of the watched keywords that have not been sent to the application.
    unsent: Vec<Keyword>,
    last_id: u64,
}

impl KeywordTracker {
    pub fn add(&mut self, reply: &ActorReply, date: i64) {
        for (name, values) in &reply.keywords {
            self.last_id += 1;
            let keyword = Keyword {
                id: self.last_id,
                date,
                name: format!("{}.{name}", reply.actor),
                values: values.clone(),
                commander: reply.commander_id.clone(),
                code: reply.code,
            };

            // If the actor is not the sender this is a copy of a previous value.
            if reply.actor == reply.sender
                && let Some((_, max_values)) =
                    WITH_HISTORY.iter().find(|(name, _)| *name == keyword.name)
            {
                let history = self.history.entry(keyword.name.clone()).or_default();
                if history.len() == *max_values {
                    history.pop_front();
                }
                history.push_back(keyword.clone());
            }
            if self.watched.contains(&keyword.name) {
                self.unsent.push(keyword.clone());
            }
            self.last.insert(keyword.name.clone(), keyword);
        }
    }

    /// Starts sending the changes in some keywords. Returns the values already known.
    pub fn watch(&mut self, names: &[String]) -> Vec<Keyword> {
        self.watched.extend(names.iter().cloned());
        names
            .iter()
            .filter_map(|name| self.last.get(name).cloned())
            .collect()
    }

    /// All the values received of a keyword, oldest first. Empty if it is not one of
    /// those for which they are kept.
    pub fn history(&self, name: &str) -> Vec<Keyword> {
        self.history
            .get(name)
            .map(|history| history.iter().cloned().collect())
            .unwrap_or_default()
    }

    pub fn take_unsent(&mut self) -> Vec<Keyword> {
        std::mem::take(&mut self.unsent)
    }

    /// Forgets all the values, which are not valid in a different server.
    pub fn clear(&mut self) {
        self.last.clear();
        self.history.clear();
        self.unsent.clear();
    }
}

/// Splits `<actor>.<keyword>`. Returns `None` if they are not valid names, since they
/// are used in commands.
pub fn split_name(name: &str) -> Option<(&str, &str)> {
    let is_valid = |part: &str| {
        !part.is_empty() && part.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')
    };
    name.split_once('.')
        .filter(|(actor, keyword)| is_valid(actor) && is_valid(keyword))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::connection::types::Keywords;

    fn reply(sender: &str, actor: &str, name: &str, value: i64) -> ActorReply {
        ActorReply {
            sender: sender.into(),
            actor: actor.into(),
            commander_id: Some("APO.Jose".into()),
            command_id: None,
            code: ReplyCode::Info,
            internal: false,
            keywords: Keywords::from([(name.into(), vec![json!(value)])]),
            text: String::new(),
        }
    }

    fn values(keywords: &[Keyword]) -> Vec<Value> {
        keywords.iter().map(|k| k.values[0].clone()).collect()
    }

    #[test]
    fn only_sends_watched_keywords() {
        let mut tracker = KeywordTracker::default();
        tracker.add(&reply("hal", "hal", "stages", 1), 10);
        assert!(tracker.take_unsent().is_empty());

        // The last value is known even if nobody was watching.
        let known = tracker.watch(&["hal.stages".into(), "hal.other".into()]);
        assert_eq!(values(&known), [1]);
        assert_eq!(known[0].name, "hal.stages");
        assert_eq!(known[0].date, 10);

        tracker.add(&reply("hal", "hal", "stages", 2), 11);
        tracker.add(&reply("tcc", "tcc", "stages", 3), 11);
        tracker.add(&reply("hal", "hal", "stages", 4), 12);
        let unsent = tracker.take_unsent();
        assert_eq!(values(&unsent), [2, 4]);
        assert!(known[0].id < unsent[0].id && unsent[0].id < unsent[1].id);
        assert!(tracker.take_unsent().is_empty());

        tracker.clear();
        assert!(tracker.watch(&["hal.stages".into()]).is_empty());
    }

    #[test]
    fn keeps_history() {
        let mut tracker = KeywordTracker::default();
        tracker.add(&reply("msg", "msg", "msg", 1), 1);
        // A copy of the value kept by the hub.
        tracker.add(&reply("keys_msg", "msg", "msg", 1), 2);
        tracker.add(&reply("msg", "msg", "msg", 2), 3);
        tracker.add(&reply("hal", "hal", "stages", 2), 3);

        assert_eq!(values(&tracker.history("msg.msg")), [1, 2]);
        assert!(tracker.history("hal.stages").is_empty());

        for value in 0..501 {
            tracker.add(&reply("hub", "hub", "user", value), 4);
        }
        let users = values(&tracker.history("hub.user"));
        assert_eq!((users.len(), &users[0]), (500, &json!(1)));
    }

    #[test]
    fn validates_names() {
        assert_eq!(split_name("tcc.AxePos"), Some(("tcc", "AxePos")));
        for name in ["tcc", "tcc.", ".x", "tcc.a b", "tcc.a.b", "tcc.a\r"] {
            assert_eq!(split_name(name), None, "{name:?}");
        }
    }
}
