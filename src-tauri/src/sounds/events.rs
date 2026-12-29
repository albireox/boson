/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: events.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Which replies have a sound. It only uses the codes and keywords, so it does not depend
//! on the type of server. The chat messages also have one, but only with their
//! notification. See `chat::process`.

use std::collections::HashMap;

use serde_json::Value;

use crate::connection::Reply;

/// Movement, in degrees, from which it is a slew. The offsets are smaller, and tracking
/// does not change the coordinates.
const MIN_SLEW: f64 = 0.1;

/// Something that has a sound. The names are those in the configuration.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum SoundEvent {
    /// A command has failed.
    Error,
    /// There is a new alert.
    Alert,
    SlewStart,
    SlewEnd,
    ExposureStart,
    ExposureEnd,
    /// There is a new chat message.
    Message,
}

impl SoundEvent {
    pub fn name(self) -> &'static str {
        match self {
            Self::Error => "error",
            Self::Alert => "error_serious",
            Self::SlewStart => "axis_slew",
            Self::SlewEnd => "axis_halt",
            Self::ExposureStart => "exposure_start",
            Self::ExposureEnd => "exposure_end",
            Self::Message => "message",
        }
    }
}

/// Finds the replies that have a sound. The actors repeat the values of their keywords,
/// so it has to remember the last ones.
#[derive(Default)]
pub struct EventDetector {
    apogee: String,
    boss: String,
    is_yao_exposing: bool,
    is_slewing: bool,
    /// The coordinates at LCO, and those before the axes started to move.
    position: Option<(f64, f64)>,
    start_position: Option<(f64, f64)>,
    /// The severity of the active alerts that nobody has acknowledged.
    alerts: HashMap<String, String>,
}

impl EventDetector {
    pub fn detect(&mut self, reply: &Reply) -> Option<SoundEvent> {
        // Internal commands can fail if an actor is not connected. Tron also reports the
        // result of all the commands as `cmds`, after the reply of the actor.
        if reply.code.is_failed() && !reply.internal && reply.sender != "cmds" {
            return Some(SoundEvent::Error);
        }
        match reply.sender.as_str() {
            "alerts" => self.detect_alert(reply),
            "tcc" => self.detect_slew(reply),
            "lcotcc" => self.detect_slew_lco(reply),
            "apogee" => self.detect_apogee(reply),
            "boss" => self.detect_boss(reply),
            "yao" => self.detect_yao(reply),
            _ => None,
        }
    }

    /// See `alertsActor/alerts_main.py` in `twistedAlertsActor`. When an alert changes it
    /// also sends the others again, and when it is over only the list without it.
    fn detect_alert(&mut self, reply: &Reply) -> Option<SoundEvent> {
        if let Some(active) = reply.keywords.get("activeAlerts") {
            let active: Vec<_> = (0..active.len())
                .map(|index| text(active, index).trim().to_string())
                .collect();
            self.alerts.retain(|id, _| active.contains(id));
        }

        let values = reply.keywords.get("alert")?;
        let id = text(values, 0);
        let severity = text(values, 1);
        let is_silent = severity.is_empty()
            || severity == "ok"
            || text(values, 3) == "disabled"
            || text(values, 4) == "ack";

        if is_silent {
            self.alerts.remove(&id);
            return None;
        }
        let previous = self.alerts.insert(id, severity.clone());
        (previous != Some(severity)).then_some(SoundEvent::Alert)
    }

    /// The offsets, including those applied while guiding, also have a `SlewBeg` and a
    /// `SlewEnd`. `MoveItems` has what has changed, as `Y` or `N`. The second one is the
    /// position of the object, and the seventh the rotator. See `msg/formatObjFields.py`
    /// and `cmd/startSlew.py` in `tcc`.
    fn detect_slew(&mut self, reply: &Reply) -> Option<SoundEvent> {
        if reply.keywords.contains_key("SlewBeg") {
            self.is_slewing = reply.keywords.get("MoveItems").is_none_or(|values| {
                let items = text(values, 0);
                [1, 6]
                    .iter()
                    .any(|&i| items.as_bytes().get(i) == Some(&b'y'))
            });
            return self.is_slewing.then_some(SoundEvent::SlewStart);
        }
        if reply.keywords.contains_key("SlewEnd") && std::mem::take(&mut self.is_slewing) {
            return Some(SoundEvent::SlewEnd);
        }
        None
    }

    /// The axes are also slewing during an offset, so wait until the telescope has moved.
    /// See `dev/tcsDevice.py` in `lcoTCC`.
    fn detect_slew_lco(&mut self, reply: &Reply) -> Option<SoundEvent> {
        if let Some(values) = reply.keywords.get("objNetPos") {
            // Position, velocity, and time of each axis.
            self.position = number(values, 0).zip(number(values, 3));
        }

        if let Some(values) = reply.keywords.get("axisCmdState") {
            // The rotator also moves when the telescope does not.
            if text(values, 0) != "slewing" {
                self.start_position = None;
                return std::mem::take(&mut self.is_slewing).then_some(SoundEvent::SlewEnd);
            }
            if self.start_position.is_none() {
                self.start_position = self.position;
            }
        }

        if !self.is_slewing
            && let Some((start, position)) = self.start_position.zip(self.position)
            && has_moved(start, position)
        {
            self.is_slewing = true;
            return Some(SoundEvent::SlewStart);
        }
        None
    }

    fn detect_apogee(&mut self, reply: &Reply) -> Option<SoundEvent> {
        let state = text(reply.keywords.get("exposureState")?, 0);
        let previous = std::mem::replace(&mut self.apogee, state);
        if previous == self.apogee {
            return None;
        }
        match self.apogee.as_str() {
            "exposing" => Some(SoundEvent::ExposureStart),
            // The actor also reports the state when it is asked.
            "done" if !previous.is_empty() => Some(SoundEvent::ExposureEnd),
            _ => None,
        }
    }

    /// After the readout it is idle. If it is aborted there is another state between them.
    fn detect_boss(&mut self, reply: &Reply) -> Option<SoundEvent> {
        let state = text(reply.keywords.get("exposureState")?, 0);
        let previous = std::mem::replace(&mut self.boss, state);
        match (previous.as_str(), self.boss.as_str()) {
            ("flushing", "flushing") => None,
            (_, "flushing") => Some(SoundEvent::ExposureStart),
            ("reading", "idle") => Some(SoundEvent::ExposureEnd),
            _ => None,
        }
    }

    /// The files are written after the readout. See `archon/actor/delegate.py` in `archon`.
    fn detect_yao(&mut self, reply: &Reply) -> Option<SoundEvent> {
        if let Some(values) = reply.keywords.get("sp2_status_names") {
            let is_exposing = (0..values.len()).any(|i| text(values, i) == "exposing");
            let was_exposing = std::mem::replace(&mut self.is_yao_exposing, is_exposing);
            return (is_exposing && !was_exposing).then_some(SoundEvent::ExposureStart);
        }
        reply
            .keywords
            .get("filenames")
            .filter(|values| !values.is_empty())
            .map(|_| SoundEvent::ExposureEnd)
    }
}

/// A value as text, in lower case. Empty if it does not exist.
fn text(values: &[Value], index: usize) -> String {
    match values.get(index) {
        Some(Value::String(value)) => value.to_lowercase(),
        Some(value) => value.to_string(),
        None => String::new(),
    }
}

fn number(values: &[Value], index: usize) -> Option<f64> {
    match values.get(index)? {
        Value::String(value) => value.parse().ok(),
        value => value.as_f64(),
    }
    .filter(|value| value.is_finite())
}

/// Compares two right ascensions and declinations.
fn has_moved(from: (f64, f64), to: (f64, f64)) -> bool {
    let ra = (to.0 - from.0).rem_euclid(360.0);
    let ra = ra.min(360.0 - ra) * to.1.to_radians().cos();
    ra.hypot(to.1 - from.1) > MIN_SLEW
}

#[cfg(test)]
mod tests {
    use SoundEvent::*;
    use serde_json::json;

    use super::*;
    use crate::connection::ReplyCode;

    fn reply(sender: &str, code: ReplyCode, keywords: Value) -> Reply {
        Reply {
            id: 1,
            date: 0,
            sender: sender.into(),
            commander: None,
            command_id: None,
            code,
            internal: false,
            mine: false,
            keywords: serde_json::from_value(keywords).unwrap(),
            text: String::new(),
        }
    }

    /// The sounds of several replies with keywords from an actor.
    fn detect(detector: &mut EventDetector, sender: &str, replies: &[Value]) -> Vec<SoundEvent> {
        replies
            .iter()
            .filter_map(|keywords| {
                detector.detect(&reply(sender, ReplyCode::Info, keywords.clone()))
            })
            .collect()
    }

    fn detect_all(sender: &str, replies: &[Value]) -> Vec<SoundEvent> {
        detect(&mut EventDetector::default(), sender, replies)
    }

    #[test]
    fn failed_commands() {
        let mut detector = EventDetector::default();
        for (code, expected) in [
            (ReplyCode::Failed, Some(Error)),
            (ReplyCode::Critical, Some(Error)),
            (ReplyCode::Error, None),
            (ReplyCode::Done, None),
        ] {
            let mut reply = reply("hal", code, json!({}));
            assert_eq!(detector.detect(&reply), expected);
            reply.sender = "cmds".into();
            assert_eq!(detector.detect(&reply), None);
            reply.sender = "hal".into();
            reply.internal = true;
            assert_eq!(detector.detect(&reply), None);
        }
    }

    #[test]
    fn alerts() {
        let alert = |id: &str, severity: &str, enabled: &str, acknowledged: &str| json!({ "alert": [id, severity, "at 10:00 found 1", enabled, acknowledged, "-1"] });
        let mut detector = EventDetector::default();
        let mut sounds = |replies: &[Value]| detect(&mut detector, "alerts", replies).len();

        assert_eq!(
            sounds(&[alert("a.b", "warn", "enabled", "noack")]),
            1
        );
        // Another one. The actor sends the first one again.
        assert_eq!(
            sounds(&[
                alert("c.d", "critical", "enabled", "noack"),
                alert("a.b", "warn", "enabled", "noack")
            ]),
            1
        );
        assert_eq!(
            sounds(&[alert("a.b", "serious", "enabled", "noack")]),
            1
        );
        assert_eq!(
            sounds(&[
                alert("a.b", "serious", "enabled", "ack"),
                alert("c.d", "ok", "enabled", "noack"),
                alert("e.f", "critical", "disabled", "noack"),
                json!({ "activeAlerts": ["a.b"] }),
            ]),
            0
        );
        assert_eq!(
            sounds(&[alert("c.d", "critical", "enabled", "noack")]),
            1
        );
    }

    #[test]
    fn alerts_that_are_over_and_come_back() {
        let alert = |id: &str| json!({ "alert": [id, "critical", "at 10:00 found 1", "enabled", "noack", "-1"] });
        let active = |ids: &[&str]| json!({ "activeAlerts": ids });
        let mut detector = EventDetector::default();
        let mut sounds = |replies: &[Value]| detect(&mut detector, "alerts", replies).len();

        assert_eq!(sounds(&[alert("a.B"), alert("c.d")]), 2);
        // Those that are still active are sent again.
        let list = active(&["a.B", " c.d"]);
        assert_eq!(sounds(&[list, alert("a.B"), alert("c.d")]), 0);
        // The actor does not send that an alert is over, only the list without it.
        assert_eq!(
            sounds(&[active(&["c.d"]), alert("c.d"), alert("a.B")]),
            1
        );
        // There are no active alerts.
        assert_eq!(sounds(&[active(&[]), alert("c.d")]), 1);
    }

    #[test]
    fn slews_at_apo() {
        let start =
            |items: &str| json!({ "SlewBeg": [1.0], "SlewDuration": [9.0], "MoveItems": [items] });
        let end = json!({ "SlewEnd": [] });
        assert_eq!(
            detect_all(
                "tcc",
                &[start("YYNNNNNNN"), end.clone(), end.clone()]
            ),
            [SlewStart, SlewEnd]
        );
        assert_eq!(
            detect_all("tcc", &[start("NNNNNNYNN"), end.clone()]),
            [SlewStart, SlewEnd]
        );
        // The offsets of the guider.
        assert_eq!(
            detect_all(
                "tcc",
                &[
                    start("NNNNYNNNN"),
                    end.clone(),
                    start("NNNNNNNYN"),
                    end.clone()
                ]
            ),
            []
        );
        assert_eq!(
            detect_all("tcc", &[json!({ "SlewBeg": [1.0] })]),
            [SlewStart]
        );
        // The last values, sent by the hub.
        assert_eq!(
            detect_all("keys_tcc", &[start("YYNNNNNNN"), end]),
            []
        );
    }

    #[test]
    fn slews_at_lco() {
        let position = |ra: f64, dec: f64| json!({ "objNetPos": [ra, 0.0, 5e9, dec, 0.0, 5e9] });
        let state = |state: &str| json!({ "axisCmdState": [state, state, "Tracking"] });

        assert_eq!(
            detect_all(
                "lcotcc",
                &[
                    position(359.9, -20.0),
                    state("Tracking"),
                    state("Slewing"),
                    position(0.5, -20.0),
                    position(20.0, -30.0),
                    state("Slewing"),
                    state("Tracking"),
                    position(20.0, -30.0),
                ]
            ),
            [SlewStart, SlewEnd]
        );
        // An offset.
        assert_eq!(
            detect_all(
                "lcotcc",
                &[
                    position(359.999, -20.0),
                    state("Slewing"),
                    position(0.001, -20.001),
                    state("Tracking"),
                    position(20.0, -20.0),
                ]
            ),
            []
        );
        // The position can be unknown.
        assert_eq!(
            detect_all(
                "lcotcc",
                &[
                    json!({ "objNetPos": ["NaN", 0, 0, "NaN", 0, 0] }),
                    state("Slewing")
                ]
            ),
            []
        );
    }

    #[test]
    fn exposures() {
        let state = |state: &str| json!({ "exposureState": [state, "OBJECT", 47] });
        assert_eq!(
            detect_all(
                "apogee",
                &[
                    "Done", "Exposing", "Exposing", "Done", "Done", "Exposing", "Failed"
                ]
                .map(state)
            ),
            [ExposureStart, ExposureEnd, ExposureStart]
        );
        assert_eq!(
            detect_all(
                "boss",
                &[
                    "IDLE",
                    "FLUSHING",
                    "FLUSHING",
                    "INTEGRATING",
                    "READING",
                    "READING",
                    "IDLE",
                    "FLUSHING",
                    "ABORTED",
                    "IDLE"
                ]
                .map(state)
            ),
            [ExposureStart, ExposureEnd, ExposureStart]
        );

        let names = |names: &[&str]| json!({ "sp2_status_names": names });
        assert_eq!(
            detect_all(
                "yao",
                &[
                    names(&["IDLE", "POWERON"]),
                    names(&["EXPOSING", "POWERON"]),
                    names(&["EXPOSING", "POWERON"]),
                    names(&["READING"]),
                    json!({ "filenames": ["/data/sdR-R2-1.fit.gz"] }),
                    json!({ "filenames": [] }),
                    names(&["IDLE"]),
                ]
            ),
            [ExposureStart, ExposureEnd]
        );
    }
}
