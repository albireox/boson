/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2027-01-01
 *  @Filename: fvc.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The type of command that took each image of the FVC.
//!
//! In `jaeger` a snapshot is a loop with only one iteration, which sends the same keywords,
//! but its targets are the positions that the robots report. See `snapshot` in
//! `actor/commands/fvc.py`. The only difference is the command, so the type is `?` if boson
//! did not see it.

use std::collections::VecDeque;

use serde_json::json;

use super::types::{ActorReply, Announcement, Keywords};

/// The last image: its path, as sent by `jaeger`, and `loop`, `snapshot`, or `?`.
const IMAGE: &str = "fvcImage";

/// Commands kept. The images are taken soon after them.
const MAX_COMMANDS: usize = 20;

#[derive(Default)]
pub struct FvcTracker {
    /// The last commands that take images, and their types.
    commands: VecDeque<(String, &'static str)>,
}

impl FvcTracker {
    /// Adds a command sent by boson or, if the server announces them, by any other client.
    pub fn add_command(&mut self, command: &Announcement) {
        let Some(kind) = get_kind(&command.actor, &command.command) else {
            return;
        };
        if self.commands.len() == MAX_COMMANDS {
            self.commands.pop_front();
        }
        self.commands.push_back((command.command_id.clone(), kind));
    }

    /// Returns the keywords that change with a reply.
    pub fn add_reply(&self, reply: &ActorReply) -> Keywords {
        // The sender of the copies of previous values is not the actor.
        if reply.actor != "jaeger" || reply.sender != reply.actor {
            return Keywords::new();
        }
        let Some(path) = reply
            .keywords
            .get("fvc_filename")
            .and_then(|values| values.first())
        else {
            return Keywords::new();
        };
        let kind = self
            .commands
            .iter()
            .rev()
            .find(|(id, _)| Some(id) == reply.command_id.as_ref())
            .map_or("?", |(_, kind)| *kind);
        Keywords::from([(IMAGE.into(), vec![path.clone(), json!(kind)])])
    }
}

fn get_kind(actor: &str, command: &str) -> Option<&'static str> {
    let mut words = command.split_whitespace();
    match (actor, words.next()?, words.next()?) {
        ("jaeger", "fvc", "loop") => Some("loop"),
        ("jaeger", "fvc", "snapshot") => Some("snapshot"),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::connection::exposures::create_reply;

    fn image(sender: &str, id: &str) -> ActorReply {
        ActorReply {
            sender: sender.into(),
            actor: "jaeger".into(),
            command_id: Some(id.into()),
            ..create_reply(Keywords::from([(
                "fvc_filename".into(),
                vec![json!("/a.fits")],
            )]))
        }
    }

    #[test]
    fn finds_the_type_of_each_image() {
        let mut tracker = FvcTracker::default();
        for (id, actor, command) in [
            ("a", "jaeger", "fvc loop --one"),
            ("b", "jaeger", "fvc  snapshot "),
            ("c", "jaeger", "fvc expose 1"),
            ("d", "jaeger", "snapshot"),
            ("e", "other", "fvc snapshot"),
        ] {
            tracker.add_command(&Announcement {
                command_id: id.into(),
                actor: actor.into(),
                command: command.into(),
            });
        }
        for (id, kind) in [
            ("a", "loop"),
            ("b", "snapshot"),
            ("c", "?"),
            ("d", "?"),
            ("e", "?"),
            ("unknown", "?"),
        ] {
            assert_eq!(
                tracker.add_reply(&image("jaeger", id)),
                Keywords::from([(IMAGE.into(), vec![json!("/a.fits"), json!(kind)])]),
                "{id}"
            );
        }
    }

    #[test]
    fn ignores_other_replies() {
        let tracker = FvcTracker::default();
        assert!(tracker.add_reply(&image("keys_jaeger", "a")).is_empty());
        let mut reply = image("jaeger", "a");
        reply.keywords = Keywords::from([("fvc_rms".into(), vec![json!(1)])]);
        assert!(tracker.add_reply(&reply).is_empty());
    }
}
