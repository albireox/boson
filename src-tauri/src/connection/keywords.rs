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
const WITH_HISTORY: [(&str, usize); 22] = [
    // One for each volume, every minute. Only the last one of each is used.
    ("apo.diskspace", 20),
    ("boss.SP1B2CCDTempRead", MAX_HISTORY),
    ("boss.SP1R0CCDTempRead", MAX_HISTORY),
    ("boss.SP1SecondaryDewarPress", MAX_HISTORY),
    // The results of each iteration of the guider.
    ("cherno.astrometry_fit", MAX_GUIDER),
    ("cherno.correction_applied", MAX_GUIDER),
    ("cherno.fit_rms_camera", MAX_GUIDER),
    ("cherno.guide_rms", MAX_GUIDER),
    // One for each user. The hub sends all of them again each time that one changes.
    ("hub.user", 500),
    ("jaeger.configuration_loaded", MAX_HISTORY),
    ("jaeger.configuration_snapshot", MAX_HISTORY),
    ("jaeger.snapshot", MAX_HISTORY),
    // The fiducials crossed by the telescope at APO, and whether the errors are corrected.
    ("mcp.altBadFiducial", MAX_FIDUCIALS),
    ("mcp.altFiducialCrossing", MAX_FIDUCIALS),
    ("mcp.altMsOn", MAX_FIDUCIALS),
    ("mcp.azBadFiducial", MAX_FIDUCIALS),
    ("mcp.azFiducialCrossing", MAX_FIDUCIALS),
    ("mcp.azMsOn", MAX_FIDUCIALS),
    ("mcp.rotBadFiducial", MAX_FIDUCIALS),
    ("mcp.rotFiducialCrossing", MAX_FIDUCIALS),
    ("mcp.rotMsOn", MAX_FIDUCIALS),
    ("msg.msg", MAX_HISTORY),
];
/// Values kept for most of those keywords.
const MAX_HISTORY: usize = 20_000;
/// More than those in a night.
const MAX_FIDUCIALS: usize = 5000;
/// More than the exposures of the guider in a night, which take more than 10 seconds.
const MAX_GUIDER: usize = 5000;

/// Keywords that are sent once for each element, such as a positioner or a camera, whose
/// name is the first value. The last ones of each element are kept.
const BY_ELEMENT: [&str; 8] = [
    "cherno.camera_solution",
    "cherno.fwhm_camera",
    "fliswarm.exposure_state",
    "fliswarm.node",
    "fliswarm.status",
    "fliswarm.temperature",
    // Those of the cameras, and that of the actor, which only has one value.
    "fliswarm.version",
    "jaeger.positioner_status",
];

/// A keyword sent to the front-end.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Keyword {
    /// Increases with each value that is received, for any keyword.
    pub id: u64,
    /// UNIX time, in milliseconds, at which it was received.
    pub date: i64,
    /// Whether it is a copy of a value sent before boson connected. It is not known when,
    /// and `date` is that of the copy.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub is_copy: bool,
    /// The last time that a copy confirmed that this is still the value, if any. `date` is
    /// still when the actor sent it.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub confirmed_at: Option<i64>,
    /// `<actor>.<keyword>`.
    pub name: String,
    pub values: Vec<Value>,
    /// Who sent the command that this replies to, if any.
    pub commander: Option<String>,
    pub code: ReplyCode,
}

impl Keyword {
    /// Whether it was received, or confirmed, after a date.
    pub fn is_known_since(&self, date: i64) -> bool {
        self.confirmed_at.unwrap_or(self.date) >= date
    }
}

/// The keywords that have changed, for a window that shows all of them.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KeywordChanges {
    /// To request the next changes.
    pub last_id: u64,
    /// Whether the previous values have to be forgotten, since they are from another server.
    pub is_reset: bool,
    pub keywords: Vec<Keyword>,
}

/// Keeps the values of the keywords, and which ones have to be sent to the application.
#[derive(Default)]
pub struct KeywordTracker {
    last: HashMap<String, Keyword>,
    history: HashMap<String, VecDeque<Keyword>>,
    /// The last values of those in `BY_ELEMENT`, for each element.
    elements: HashMap<String, HashMap<String, Keyword>>,
    watched: HashSet<String>,
    /// Values of the watched keywords that have not been sent to the application.
    unsent: Vec<Keyword>,
    last_id: u64,
    /// The identifier used when the values were forgotten.
    cleared_id: u64,
}

impl KeywordTracker {
    pub fn add(&mut self, reply: &ActorReply, date: i64) {
        for (name, values) in &reply.keywords {
            self.last_id += 1;
            let name = format!("{}.{name}", reply.actor);
            let is_copy = reply.actor != reply.sender;
            // When boson connects again it receives copies of the values that it has.
            let known = self
                .last
                .get(&name)
                .filter(|last| is_copy && last.values == *values);
            let keyword = Keyword {
                id: self.last_id,
                date: known.map_or(date, |last| last.date),
                is_copy: known.map_or(is_copy, |last| last.is_copy),
                confirmed_at: known.map(|_| date),
                name,
                values: values.clone(),
                commander: reply.commander_id.clone(),
                code: reply.code,
            };

            if !is_copy
                && BY_ELEMENT.contains(&keyword.name.as_str())
                && let Some(element) = keyword.values.first()
            {
                self.elements
                    .entry(keyword.name.clone())
                    .or_default()
                    .insert(element.to_string(), keyword.clone());
            }
            if !is_copy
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

    pub fn last(&self, name: &str) -> Option<Keyword> {
        self.last.get(name).cloned()
    }

    /// All the values received of a keyword, or only the last ones of each element if it
    /// is one of `BY_ELEMENT`, oldest first. Empty if they are not kept.
    pub fn history(&self, name: &str) -> Vec<Keyword> {
        if let Some(elements) = self.elements.get(name) {
            let mut keywords: Vec<_> = elements.values().cloned().collect();
            keywords.sort_by_key(|keyword| keyword.id);
            return keywords;
        }
        self.history
            .get(name)
            .map(|history| history.iter().cloned().collect())
            .unwrap_or_default()
    }

    /// The last values of all the keywords that have changed after an identifier, which is
    /// zero to get all of them.
    pub fn changes(&self, since: u64) -> KeywordChanges {
        KeywordChanges {
            last_id: self.last_id,
            is_reset: since < self.cleared_id,
            keywords: self
                .last
                .values()
                .filter(|keyword| keyword.id > since)
                .cloned()
                .collect(),
        }
    }

    pub fn take_unsent(&mut self) -> Vec<Keyword> {
        std::mem::take(&mut self.unsent)
    }

    /// Forgets all the values, which are not valid in a different server.
    pub fn clear(&mut self) {
        self.last.clear();
        self.history.clear();
        self.elements.clear();
        self.unsent.clear();
        self.last_id += 1;
        self.cleared_id = self.last_id;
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
            announcement: None,
            rejection: None,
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

        for name in ["azFiducialCrossing", "azBadFiducial", "azMsOn"] {
            tracker.add(&reply("mcp", "mcp", name, 1), 4);
            tracker.add(&reply("mcp", "mcp", name, 2), 5);
            assert_eq!(
                values(&tracker.history(&format!("mcp.{name}"))),
                [1, 2]
            );
        }

        for name in [
            "astrometry_fit",
            "correction_applied",
            "fit_rms_camera",
            "guide_rms",
        ] {
            tracker.add(&reply("cherno", "cherno", name, 1), 4);
            tracker.add(&reply("cherno", "cherno", name, 2), 5);
            assert_eq!(
                values(&tracker.history(&format!("cherno.{name}"))),
                [1, 2]
            );
        }

        for value in 0..501 {
            tracker.add(&reply("hub", "hub", "user", value), 4);
        }
        let users = values(&tracker.history("hub.user"));
        assert_eq!((users.len(), &users[0]), (500, &json!(1)));
    }

    #[test]
    fn keeps_last_values_of_elements() {
        let status = |sender: &str, id: i64, alpha: f64| {
            let mut reply = reply(sender, "jaeger", "positioner_status", 0);
            let values = vec![json!(id), json!(alpha)];
            reply.keywords = Keywords::from([("positioner_status".into(), values)]);
            reply
        };
        let mut tracker = KeywordTracker::default();
        tracker.add(&status("jaeger", 1, 10.0), 1);
        tracker.add(&status("jaeger", 2, 20.0), 1);
        tracker.add(&status("jaeger", 1, 30.0), 2);
        tracker.add(&status("keys_jaeger", 2, 40.0), 3);

        let history: Vec<_> = tracker
            .history("jaeger.positioner_status")
            .into_iter()
            .map(|keyword| (keyword.values, keyword.date))
            .collect();
        assert_eq!(
            history,
            [
                (vec![json!(2), json!(20.0)], 1),
                (vec![json!(1), json!(30.0)], 2)
            ]
        );

        tracker.clear();
        assert!(tracker.history("jaeger.positioner_status").is_empty());
    }

    #[test]
    fn keeps_the_version_of_each_camera() {
        let mut tracker = KeywordTracker::default();
        for version in [&["0.7.0"][..], &["gfa1", "0.8.0"], &["gfa5", "0.8.0"]] {
            let mut reply = reply("fliswarm", "fliswarm", "version", 0);
            let values = version.iter().map(|value| json!(value)).collect();
            reply.keywords = Keywords::from([("version".into(), values)]);
            tracker.add(&reply, 1);
        }
        assert_eq!(
            values(&tracker.history("fliswarm.version")),
            ["0.7.0", "gfa1", "gfa5"]
        );
    }

    #[test]
    fn returns_changes_of_all_the_keywords() {
        let mut tracker = KeywordTracker::default();
        assert_eq!(tracker.changes(0).keywords, []);

        tracker.add(&reply("hal", "hal", "stages", 1), 1);
        tracker.add(&reply("tcc", "tcc", "AxePos", 2), 1);
        let first = tracker.changes(0);
        assert_eq!((first.keywords.len(), first.is_reset), (2, false));

        // Only the last value.
        tracker.add(&reply("tcc", "tcc", "AxePos", 3), 2);
        tracker.add(&reply("tcc", "tcc", "AxePos", 4), 2);
        let second = tracker.changes(first.last_id);
        assert_eq!(values(&second.keywords), [4]);
        assert!(tracker.changes(second.last_id).keywords.is_empty());

        // The values of another server, even before receiving anything from the new one.
        tracker.clear();
        let third = tracker.changes(second.last_id);
        assert!(third.is_reset && third.keywords.is_empty());
        tracker.add(&reply("hal", "hal", "stages", 5), 3);
        assert_eq!(
            values(&tracker.changes(second.last_id).keywords),
            [5]
        );
        assert!(!tracker.changes(third.last_id).is_reset);
    }

    #[test]
    fn marks_copies() {
        let mut tracker = KeywordTracker::default();
        let names = ["jaeger.folded".to_string()];
        let mut last = |sender: &str, value: i64, date: i64| {
            tracker.add(&reply(sender, "jaeger", "folded", value), date);
            let keyword = tracker.watch(&names).remove(0);
            (keyword.date, keyword.is_copy)
        };
        assert_eq!(last("keys_jaeger", 1, 10), (10, true));
        assert_eq!(last("jaeger", 1, 20), (20, false));
        // The date is known if it has not changed since then.
        assert_eq!(last("keys_jaeger", 1, 30), (20, false));
        assert_eq!(last("keys_jaeger", 2, 40), (40, true));
    }

    #[test]
    fn copies_confirm_the_values() {
        let mut tracker = KeywordTracker::default();
        let names = ["hal.stages".to_string()];
        tracker.add(&reply("hal", "hal", "stages", 1), 10);
        let sent = tracker.watch(&names).remove(0);
        assert!(sent.is_known_since(10) && !sent.is_known_since(20));

        // After connecting again at 20.
        tracker.add(&reply("keys_hal", "hal", "stages", 1), 21);
        let confirmed = tracker.watch(&names).remove(0);
        assert_eq!((confirmed.date, confirmed.is_copy), (10, false));
        assert!(confirmed.is_known_since(20) && !confirmed.is_known_since(30));
        assert_eq!(
            serde_json::to_value(&confirmed).unwrap()["confirmedAt"],
            21
        );

        tracker.add(&reply("hal", "hal", "stages", 1), 40);
        assert_eq!(tracker.watch(&names)[0].confirmed_at, None);
    }

    #[test]
    fn validates_names() {
        assert_eq!(split_name("tcc.AxePos"), Some(("tcc", "AxePos")));
        for name in ["tcc", "tcc.", ".x", "tcc.a b", "tcc.a.b", "tcc.a\r"] {
            assert_eq!(split_name(name), None, "{name:?}");
        }
    }
}
