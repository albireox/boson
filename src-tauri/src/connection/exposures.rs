/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: exposures.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The flavours of the exposures of the BOSS spectrographs.
//!
//! Neither `boss`, at APO, nor `yao`, at LCO, has a keyword for the flavour, so it is that of
//! the command that started the exposure. It is `?` if boson did not see that command.
//!
//! `yao` sends the number of the exposure when it starts, but `boss` only after reading it.
//! Until then it is calculated from the previous one, counting those that were aborted.
//!
//! This is temporary, until both actors have a keyword with the number and the flavour of the
//! current exposure. See <https://github.com/sdss/bossICC/issues/8> and
//! <https://github.com/sdss/yao/issues/32>.

use std::collections::VecDeque;

use serde_json::{Value, json};

use super::types::{ActorReply, Announcement, Keywords, ReplyCode};

/// The name of the actor in the keywords created here, which do not exist in the server.
pub const ACTOR: &str = "boson";

/// The exposure that started last: its number, as the actor will send it or null if it is not
/// known, and its flavour.
const CURRENT: &str = "bossCurrent";
/// The last exposure that was read: its number, as sent by the actor, and its flavour.
const LAST: &str = "bossLast";

const UNKNOWN: &str = "?";

/// Commands kept. The exposures start soon after them.
const MAX_COMMANDS: usize = 50;

/// Follows the exposures using the replies of the actors.
#[derive(Default)]
pub struct ExposureTracker {
    /// The last commands that expose, and their flavours.
    commands: VecDeque<(String, &'static str)>,
    current: Option<Exposure>,
    /// The last `boss.exposureState`, in upper case. Empty if it is not known.
    boss_state: String,
    /// The last number used by `boss`, if all the exposures since it was sent are known.
    boss_number: Option<i64>,
}

struct Exposure {
    command_id: Option<String>,
    flavour: &'static str,
    number: Option<Value>,
}

impl ExposureTracker {
    /// Adds a command sent by boson or, if the server announces them, by any other client.
    pub fn add_command(&mut self, command: &Announcement) {
        let Some(flavour) = get_flavour(&command.actor, &command.command) else {
            return;
        };
        if self.commands.len() == MAX_COMMANDS {
            self.commands.pop_front();
        }
        self.commands
            .push_back((command.command_id.clone(), flavour));
    }

    /// Returns the keywords that change with a reply.
    pub fn add_reply(&mut self, reply: &ActorReply) -> Keywords {
        // Copies of previous values do not say what is happening now.
        if reply.sender != reply.actor {
            return Keywords::new();
        }
        match reply.actor.as_str() {
            "boss" => self.add_boss(reply),
            "yao" => self.add_yao(reply),
            _ => Keywords::new(),
        }
    }

    /// Forgets the current exposure, since another one can start without a connection.
    pub fn reset(&mut self) {
        self.current = None;
        self.boss_state.clear();
        self.boss_number = None;
    }

    /// See `Commands/ExposureCmd.py` and, since version 7, `exposure.py` in bossICC.
    fn add_boss(&mut self, reply: &ActorReply) -> Keywords {
        let mut changes = Keywords::new();

        // Sent after the readout, before the state is idle.
        if let Some(number) = first(reply, "exposureId") {
            self.boss_number = number.as_i64();
            let flavour = self.current.as_ref().map_or(UNKNOWN, |item| item.flavour);
            changes.insert(LAST.into(), vec![number.clone(), json!(flavour)]);
        }

        if let Some(state) = first(reply, "exposureState").and_then(Value::as_str) {
            let state = state.to_uppercase();
            changes.extend(self.set_boss_state(reply, &state));
            self.boss_state = state;
        } else if reply.code.is_failed()
            && self.boss_state == "IDLE"
            && self.find_flavour(reply).is_some()
        {
            // It failed before flushing, and it is not known if it has used a number.
            self.boss_number = None;
        }

        changes
    }

    fn set_boss_state(&mut self, reply: &ActorReply, state: &str) -> Keywords {
        let is_active = |state: &str| !["", "IDLE", "ABORTED"].contains(&state);
        if state == "IDLE" {
            self.current = None;
        }
        // The readout can be a different command, but it is the same exposure.
        if !is_active(state) || is_active(&self.boss_state) {
            return Keywords::new();
        }

        let aborted = self.current.take();
        let flavour = aborted.as_ref().map(|exposure| exposure.flavour);
        // An aborted exposure can be read with `exposure readout`. Anything else, including
        // `exposure recover`, uses the next number, even if it is aborted later.
        let number = match aborted {
            Some(exposure) if state == "LEGIBLE" => exposure.number,
            _ => {
                self.boss_number = self.boss_number.map(|number| number + 1);
                self.boss_number.map(Value::from)
            }
        };
        self.start(reply, number, flavour)
    }

    /// See `ExposureDelegate`, in archon.
    fn add_yao(&mut self, reply: &ActorReply) -> Keywords {
        // Despite its name, it is the number of the exposure that is starting.
        if let Some(number) = first(reply, "next_exposure_no") {
            return self.start(reply, Some(number.clone()), None);
        }
        if first(reply, "filenames").is_some()
            && let Some(Exposure {
                flavour,
                number: Some(number),
                ..
            }) = self.current.take()
        {
            return Keywords::from([(LAST.into(), vec![number, json!(flavour)])]);
        }
        // Not read, for example because it was aborted.
        if reply.code.is_failed()
            && reply.command_id.is_some()
            && self
                .current
                .as_ref()
                .is_some_and(|current| current.command_id == reply.command_id)
        {
            self.current = None;
        }
        Keywords::new()
    }

    /// The flavour of the command to which this replies, if it exposes.
    fn find_flavour(&self, reply: &ActorReply) -> Option<&'static str> {
        self.commands
            .iter()
            .rev()
            .find(|(id, _)| Some(id) == reply.command_id.as_ref())
            .map(|(_, flavour)| *flavour)
    }

    /// Starts an exposure. If the command does not expose, it is reading the previous one,
    /// which had this flavour.
    fn start(
        &mut self,
        reply: &ActorReply,
        number: Option<Value>,
        previous: Option<&'static str>,
    ) -> Keywords {
        let flavour = self.find_flavour(reply).or(previous).unwrap_or(UNKNOWN);
        let values = vec![number.clone().unwrap_or_default(), json!(flavour)];
        self.current = Some(Exposure {
            command_id: reply.command_id.clone(),
            flavour,
            number,
        });
        Keywords::from([(CURRENT.into(), values)])
    }
}

/// The reply with which the keywords created here are added to the others.
pub fn create_reply(keywords: Keywords) -> ActorReply {
    ActorReply {
        sender: ACTOR.into(),
        actor: ACTOR.into(),
        commander_id: None,
        command_id: None,
        code: ReplyCode::Info,
        internal: true,
        keywords,
        text: String::new(),
        announcement: None,
        rejection: None,
    }
}

fn first<'a>(reply: &'a ActorReply, keyword: &str) -> Option<&'a Value> {
    reply.keywords.get(keyword)?.first()
}

/// The flavour, with the same names for both actors. Missing if the command does not expose.
fn get_flavour(actor: &str, command: &str) -> Option<&'static str> {
    let mut words = command.split_whitespace();
    let verb = words.next()?;
    match (actor, verb) {
        // `exposure <flavour> ...` in all the versions. The Hartmanns are arcs.
        ("boss", "exposure") => match words.next()? {
            "science" => Some("object"),
            "arc" => Some("arc"),
            "flat" => Some("flat"),
            "dark" => Some("dark"),
            "bias" => Some("bias"),
            _ => None,
        },
        ("yao", "hartmann") => Some("arc"),
        ("yao", "expose") => {
            let mut flavour = "object";
            for word in words {
                match word {
                    "--object" => flavour = "object",
                    "--arc" => flavour = "arc",
                    "--flat" => flavour = "flat",
                    "--dark" => flavour = "dark",
                    "--bias" => flavour = "bias",
                    // Two flavours with the same command.
                    "--with-dark" => return None,
                    _ => {}
                }
            }
            Some(flavour)
        }
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn command(id: &str, actor: &str, command: &str) -> Announcement {
        Announcement {
            command_id: id.into(),
            actor: actor.into(),
            command: command.into(),
        }
    }

    fn reply(actor: &str, id: &str, code: ReplyCode, keywords: &[(&str, Value)]) -> ActorReply {
        ActorReply {
            sender: actor.into(),
            actor: actor.into(),
            command_id: Some(id.into()),
            code,
            ..create_reply(
                keywords
                    .iter()
                    .map(|(name, value)| ((*name).into(), vec![value.clone()]))
                    .collect(),
            )
        }
    }

    /// The changes after some replies of an actor.
    fn send(
        tracker: &mut ExposureTracker,
        actor: &str,
        replies: &[(&str, &str, Value)],
    ) -> Vec<Value> {
        replies
            .iter()
            .flat_map(|(id, name, value)| {
                let reply = reply(
                    actor,
                    id,
                    ReplyCode::Info,
                    &[(name, value.clone())],
                );
                tracker.add_reply(&reply)
            })
            .map(|(name, values)| json!([name, values]))
            .collect()
    }

    #[test]
    fn reads_the_flavours() {
        for (actor, text, flavour) in [
            (
                "boss",
                "exposure science itime=900.0 noreadout",
                Some("object"),
            ),
            (
                "boss",
                "exposure arc hartmann=left itime=4  ",
                Some("arc"),
            ),
            ("boss", "exposure dark --itime 900", Some("dark")),
            ("boss", "exposure bias", Some("bias")),
            ("boss", "exposure readout", None),
            ("boss", "status", None),
            ("yao", "expose 900", Some("object")),
            (
                "yao",
                "expose --flat 10 --no-readout",
                Some("flat"),
            ),
            ("yao", "expose --count 2 --bias", Some("bias")),
            ("yao", "expose --flat --with-dark 10", None),
            ("yao", "hartmann --sub-frame 45", Some("arc")),
            ("yao", "read", None),
            ("apogee", "expose --dark", None),
            ("boss", "", None),
        ] {
            assert_eq!(
                get_flavour(actor, text),
                flavour,
                "{actor} {text}"
            );
        }
    }

    #[test]
    fn follows_the_exposures_of_boss() {
        let mut tracker = ExposureTracker::default();
        tracker.add_command(&command(
            "hal/1",
            "boss",
            "exposure flat itime=25",
        ));
        // As HAL does, with a different command for the readout.
        let changes = send(
            &mut tracker,
            "boss",
            &[
                ("hal/1", "exposureState", json!("FLUSHING")),
                ("hal/1", "exposureState", json!("INTEGRATING")),
            ],
        );
        assert_eq!(changes, [json!(["bossCurrent", [null, "flat"]])]);

        // It is rejected, so it does not change the exposure.
        tracker.add_command(&command("me/1", "boss", "exposure arc itime=4"));
        tracker.add_reply(&reply("boss", "me/1", ReplyCode::Failed, &[]));
        let changes = send(
            &mut tracker,
            "boss",
            &[
                ("me/2", "exposureState", json!("INTEGRATING")),
                ("hal/1", "exposureState", json!("LEGIBLE")),
                ("hal/2", "exposureState", json!("READING")),
                ("hal/2", "exposureId", json!(408_843)),
                ("hal/2", "exposureState", json!("IDLE")),
            ],
        );
        assert_eq!(changes, [json!(["bossLast", [408_843, "flat"]])]);
    }

    #[test]
    fn does_not_know_the_flavour_without_the_command() {
        let mut tracker = ExposureTracker::default();
        let exposure = [
            ("a", "exposureState", json!("READING")),
            ("a", "exposureId", json!(5)),
            ("a", "exposureState", json!("IDLE")),
        ];
        let unknown = [
            json!(["bossCurrent", [null, "?"]]),
            json!(["bossLast", [5, "?"]]),
        ];
        assert_eq!(send(&mut tracker, "boss", &exposure), unknown);

        // The connection is lost during an exposure.
        tracker.add_command(&command("b", "boss", "exposure arc itime=4"));
        send(
            &mut tracker,
            "boss",
            &[("b", "exposureState", json!("INTEGRATING"))],
        );
        tracker.reset();
        assert_eq!(send(&mut tracker, "boss", &exposure), unknown);
    }

    /// The number and the flavour of the exposures that start.
    fn get_started(tracker: &mut ExposureTracker, states: &[(&str, &str)]) -> Vec<Value> {
        let replies: Vec<_> = states
            .iter()
            .map(|(id, state)| (*id, "exposureState", json!(state)))
            .collect();
        send(tracker, "boss", &replies)
            .into_iter()
            .map(|change| change[1].clone())
            .collect()
    }

    #[test]
    fn counts_the_exposures_of_boss() {
        let mut tracker = ExposureTracker::default();
        for (id, text) in [
            ("a", "exposure arc itime=4"),
            ("b", "exposure flat itime=25"),
            ("c", "exposure science itime=900"),
        ] {
            tracker.add_command(&command(id, "boss", text));
        }
        send(
            &mut tracker,
            "boss",
            &[
                ("x", "exposureId", json!(10)),
                ("x", "exposureState", json!("IDLE")),
            ],
        );

        // Aborted and cleared. It also uses a number.
        let states = [("a", "FLUSHING"), ("a", "ABORTED"), ("y", "IDLE")];
        assert_eq!(
            get_started(&mut tracker, &states),
            [json!([11, "arc"])]
        );

        // Aborted, but then read. It is the same exposure.
        let states = [("b", "INTEGRATING"), ("b", "ABORTED"), ("y", "LEGIBLE")];
        assert_eq!(
            get_started(&mut tracker, &states),
            [json!([12, "flat"]), json!([12, "flat"])]
        );
        // The readout fails, and it is recovered as a new one.
        let states = [("y", "ABORTED"), ("z", "READING")];
        assert_eq!(
            get_started(&mut tracker, &states),
            [json!([13, "flat"])]
        );
        let read = [
            ("z", "exposureId", json!(13)),
            ("z", "exposureState", json!("IDLE")),
        ];
        assert_eq!(
            send(&mut tracker, "boss", &read),
            [json!(["bossLast", [13, "flat"]])]
        );

        assert_eq!(
            get_started(&mut tracker, &[("c", "FLUSHING")]),
            [json!([14, "object"])]
        );
    }

    #[test]
    fn does_not_guess_the_number() {
        let read = [
            ("x", "exposureId", json!(10)),
            ("x", "exposureState", json!("IDLE")),
        ];
        let start = [("a", "FLUSHING")];
        let mut tracker = ExposureTracker::default();
        tracker.add_command(&command("a", "boss", "exposure arc itime=4"));
        tracker.add_command(&command("b", "boss", "exposure flat itime=4"));

        // Others may have been aborted while the connection was lost.
        send(&mut tracker, "boss", &read);
        tracker.reset();
        assert_eq!(
            get_started(&mut tracker, &start),
            [json!([null, "arc"])]
        );

        // It is rejected during an exposure, so it does not use a number.
        let rejected = reply("boss", "b", ReplyCode::Failed, &[]);
        tracker.add_reply(&rejected);
        send(&mut tracker, "boss", &read);
        assert_eq!(
            get_started(&mut tracker, &start),
            [json!([11, "arc"])]
        );

        // It fails before starting, but it may have used it.
        send(&mut tracker, "boss", &read);
        tracker.add_reply(&rejected);
        assert_eq!(
            get_started(&mut tracker, &start),
            [json!([null, "arc"])]
        );
    }

    #[test]
    fn ignores_copies() {
        let mut tracker = ExposureTracker::default();
        let mut copy = reply(
            "boss",
            "a",
            ReplyCode::Info,
            &[("exposureId", json!(5))],
        );
        copy.sender = "keys_boss".into();
        assert!(tracker.add_reply(&copy).is_empty());
    }

    #[test]
    fn follows_the_exposures_of_yao() {
        let mut tracker = ExposureTracker::default();
        tracker.add_command(&command(
            "hal/1",
            "yao",
            "expose --arc 45 --no-readout",
        ));
        let changes = send(
            &mut tracker,
            "yao",
            &[
                ("hal/1", "next_exposure_no", json!(20)),
                (
                    "hal/2",
                    "filenames",
                    json!("/data/sdR-b2-00000020.fit.gz"),
                ),
            ],
        );
        assert_eq!(
            changes,
            [
                json!(["bossCurrent", [20, "arc"]]),
                json!(["bossLast", [20, "arc"]]),
            ]
        );

        // It is aborted, and then other files are recovered.
        send(
            &mut tracker,
            "yao",
            &[("hal/3", "next_exposure_no", json!(21))],
        );
        tracker.add_reply(&reply("yao", "hal/3", ReplyCode::Failed, &[]));
        let recovered = [("me/1", "filenames", json!("/data/other.fit.gz"))];
        assert!(send(&mut tracker, "yao", &recovered).is_empty());
    }
}
