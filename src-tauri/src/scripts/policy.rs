/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: policy.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! What the external scripts can send.
//!
//! A script can only command the actors in its manifest. Besides, some commands need a
//! permission, which the script has to ask for in its manifest and boson has to grant.
//! It grants those to move the telescope and the robots, but not the one to take the
//! semaphore of the MCP: see [`GRANTED`].
//!
//! For the actors that can move the telescope or the robots, themselves or by asking other actor, only
//! the commands known to be safe are allowed. The TCC accepts abbreviations (`off` is
//! `offset`), so a list of those that are not allowed would be easy to bypass by mistake.

use anyhow::{Result, bail, ensure};
use serde::Deserialize;

use super::Manifest;

/// Something that not all the scripts can do.
#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Permission {
    /// Move the axes, or change something that affects how they move, such as the brakes,
    /// the counterweights, or the bypasses.
    Axes,
    /// Move the robots of the FPS, or change something that affects how they move, such as
    /// their power, their configuration, or the lock after a collision.
    Robots,
    /// Take or release the semaphore of the MCP.
    Semaphore,
}

/// The permissions that the scripts can have, if their manifest includes them.
const GRANTED: &[Permission] = &[Permission::Axes, Permission::Robots];

impl Permission {
    fn description(self) -> &'static str {
        match self {
            Self::Axes => "move the telescope",
            Self::Robots => "move the robots",
            Self::Semaphore => "take the semaphore of the MCP",
        }
    }
}

/// Fails if a script cannot send a command, `<actor> <command>`.
pub fn check(manifest: &Manifest, observatory: &str, command: &str) -> Result<()> {
    check_with(manifest, observatory, command, GRANTED)
}

fn check_with(
    manifest: &Manifest,
    observatory: &str,
    command: &str,
    granted: &[Permission],
) -> Result<()> {
    ensure!(
        manifest.is_for(observatory),
        "this script is not for {observatory}"
    );

    let (actor, body) = command
        .trim()
        .split_once(char::is_whitespace)
        .unwrap_or((command.trim(), ""));
    ensure!(
        manifest.actors.iter().any(|allowed| allowed == actor),
        "this script cannot send commands to {actor:?}, which is not in its manifest"
    );

    for permission in required(actor, body) {
        let what = permission.description();
        if !granted.contains(permission) {
            bail!("external scripts cannot {what}: {command:?} is not allowed");
        }
        ensure!(
            manifest.permissions.contains(permission),
            "{command:?} can {what}, and the manifest does not ask for that permission"
        );
    }
    Ok(())
}

/// The permissions needed for a command, all of them.
fn required(actor: &str, body: &str) -> &'static [Permission] {
    let body = body.to_lowercase();
    let words: Vec<_> = body.split_whitespace().collect();

    if actor == "mcp" && words.first().is_some_and(|verb| verb.starts_with("sem")) {
        return &[Permission::Semaphore];
    }
    if is_safe(actor, &words) {
        return &[];
    }
    restrictions(actor)
}

/// The permissions needed for the commands of an actor that are not known to be safe. Empty
/// if it cannot move anything that needs a permission.
fn restrictions(actor: &str) -> &'static [Permission] {
    match actor {
        // The TCC is `lcotcc` at LCO. `cherno`, and `guider` before it, guide by sending
        // offsets to the TCC (see `cherno/tcc.py`).
        "tcc" | "lcotcc" | "mcp" | "cherno" | "guider" => &[Permission::Axes],
        "jaeger" => &[Permission::Robots],
        // `hal`, and `sop` before it, also move the robots (see `hal/macros/goto_field.py`).
        // `hub` and `perms` are part of Tron, and control all the actors.
        "hal" | "sop" | "hub" | "perms" => &[Permission::Axes, Permission::Robots],
        // Its `passAlong` sends any command to any actor (see `apogeeqlCmd.py`).
        "apogeeql" => &[Permission::Axes, Permission::Robots, Permission::Semaphore],
        _ => &[],
    }
}

/// Whether a command does not need permissions, although others of the same actor do.
fn is_safe(actor: &str, words: &[&str]) -> bool {
    match (actor, words) {
        // Common to all the actors.
        (_, ["ping" | "version" | "help" | "status"]) => true,
        // The lamps and the petals. See `src/renderer/Mcp/commands.ts`. HAL writes them with a
        // dot (`ff.on`, in `hal/macros/apogee_dome_flat.py`).
        ("mcp", [verb]) => matches!(
            verb.replace('.', "_").as_str(),
            "info"
                | "ff_on"
                | "ff_off"
                | "ffl_on"
                | "ffl_off"
                | "ne_on"
                | "ne_off"
                | "hgcd_on"
                | "hgcd_off"
                | "uv_on"
                | "uv_off"
                | "wht_on"
                | "wht_off"
                | "ffs_open"
                | "ffs_close"
        ),
        // See `tccCmdParser.py` in tcc, and `tccLCOCmdParser.py` in lcoTCC.
        ("tcc" | "lcotcc", ["show" | "broadcast" | "convert", ..]) => true,
        ("tcc" | "lcotcc", ["axis" | "device", "status"]) => true,
        ("tcc" | "lcotcc", ["set", value]) => is_focus(value),
        // The flat field lamp at LCO.
        ("lcotcc", ["ff", "on" | "off" | "status"]) => true,
        // See `hal/actor/commands`. The bypasses skip checks that are done before moving.
        ("hal", ["status", "--full"]) => true,
        ("hal", ["expose", ..] | ["abort-exposures"]) => true,
        // It only uses the petals, the lamps, and the shutter, and exposes.
        ("hal", ["calibrations", "apogee-dome-flat"]) => true,
        ("hal", ["script", "list" | "running" | "get-steps", ..]) => true,
        ("cherno", ["stop"]) => true,
        // Exposes once and measures the images. It is the only form that never sends offsets:
        // `correct` is false in `Guider.process()`, in `cherno/guider.py`. No other options
        // are allowed, since `--apply` after `--no-apply` replaces it.
        ("cherno", ["acquire", "--no-apply"]) => true,
        ("cherno", ["acquire", "--no-apply", "--exposure-time", time]) => time
            .parse::<f64>()
            .is_ok_and(|time| time.is_finite() && time > 0.0),
        ("apogeeql", ["update" | "checkdisks" | "startidl" | "stopidl"]) => true,
        // See `jaeger/actor/commands`. Stopping the robots is always allowed.
        ("jaeger", ["stop"]) => true,
        ("jaeger", ["status", options @ ..]) => options
            .iter()
            .all(|option| matches!(*option, "-q" | "--quiet") || option.parse::<u32>().is_ok()),
        ("jaeger", ["alerts" | "chiller" | "fvc" | "ieb", "status"]) => true,
        ("jaeger", ["ieb" | "debug", "info"] | ["pollers", "list"]) => true,
        // The LEDs are not allowed, since they could affect the corrections of the FVC loop.
        ("jaeger", ["fvc", "expose"]) => true,
        ("jaeger", ["fvc", "expose", time]) => time.parse::<f64>().is_ok_and(|time| time > 0.0),
        // Without a path, since it would overwrite the file.
        ("jaeger", ["snapshot"]) => true,
        _ => false,
    }
}

/// Whether it is `focus=<number>`, optionally with `/incremental`.
fn is_focus(value: &str) -> bool {
    value
        .strip_prefix("focus=")
        .map(|value| value.strip_suffix("/incremental").unwrap_or(value))
        .is_some_and(|value| value.parse::<f64>().is_ok_and(f64::is_finite))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn manifest(permissions: &[Permission]) -> Manifest {
        let actors = [
            "tcc", "lcotcc", "mcp", "hal", "cherno", "boss", "hub", "sop", "guider", "jaeger",
            "perms",
        ];
        Manifest {
            actors: actors.map(String::from).to_vec(),
            permissions: permissions.to_vec(),
            ..Manifest::example()
        }
    }

    fn is_allowed(command: &str) -> bool {
        check(&manifest(&[]), "APO", command).is_ok()
    }

    #[test]
    fn allows_only_the_actors_in_the_manifest() {
        assert!(is_allowed("boss exposureState"));
        for command in ["apogee status", "BOSS status", "boss.x status", ""] {
            assert!(!is_allowed(command), "{command}");
        }
    }

    #[test]
    fn allows_only_the_observatories_in_the_manifest() {
        let manifest = Manifest {
            observatories: vec!["LCO".into()],
            ..manifest(&[])
        };
        assert!(check(&manifest, "LCO", "tcc status").is_ok());
        assert!(check(&manifest, "APO", "tcc status").is_err());
    }

    #[test]
    fn allows_safe_commands() {
        for command in [
            "tcc show time",
            "tcc axis status",
            "tcc set focus=-12.5",
            "tcc SET Focus=10/Incremental",
            "tcc broadcast \"offset = 1\"",
            "mcp ffs_open",
            "mcp status",
            "hal status --full",
            "hal expose -c 1",
            "hal script running",
            "cherno status",
            "cherno acquire --no-apply",
            "cherno acquire --no-apply --exposure-time 5",
            "lcotcc show status",
            "lcotcc device status",
            "lcotcc set focus=10",
            "lcotcc ff on",
            "lcotcc ff off",
            "mcp ff.on",
            "mcp ff.off",
            "mcp ffs.open",
            "mcp ffs.close",
            "hal expose --count 2 --no-boss",
            "hal calibrations apogee-dome-flat",
            "jaeger status",
            "jaeger status 10 235 --quiet",
            "jaeger stop",
            "jaeger ieb status",
            "jaeger fvc status",
            "jaeger fvc expose",
            "jaeger fvc expose 2.5",
            "jaeger snapshot",
        ] {
            assert!(is_allowed(command), "{command}");
        }
    }

    #[test]
    fn allows_exposures_lamps_and_shutters() {
        let mut manifest = manifest(&[]);
        for actor in ["yao", "apogee", "apogeecal", "apogeefpi", "lcolamps"] {
            manifest.actors.push(actor.to_string());
        }
        for command in [
            "boss exposure science --itime=900",
            "yao expose 900",
            "yao mech open shutter",
            "apogee expose nreads=47",
            "apogee shutter open",
            "apogeecal shutterOpen",
            "apogeefpi open",
            "lcolamps on HeAr",
        ] {
            check(&manifest, "APO", command).unwrap();
        }
    }

    #[test]
    fn does_not_allow_moving_the_telescope() {
        for command in [
            "tcc track 10,20 icrs",
            "tcc offset arc 1,1",
            // Abbreviations, comments, and other ways of writing them.
            "tcc off arc 1,1",
            "tcc  OFFSET  arc 1,1",
            "tcc\toffset arc 1,1",
            "tcc offset/computed arc 1,1",
            "tcc axis stop",
            "tcc axis status stop",
            "tcc axis init",
            "tcc talk az move 10",
            "tcc set focus=1,scale=2",
            "tcc set focus=nan",
            "tcc set inst=x",
            "tcc",
            "mcp alt move 10",
            "mcp alt goto_pos_va 1 2 3",
            "mcp ALT BRAKE_OFF",
            "mcp cwmov 1 100",
            "mcp ffs_open alt",
            "hal goto-field",
            "hal gotoStow",
            "hal auto-pilot",
            "hal script run x",
            "hal bypass enable all",
            "cherno acquire",
            "cherno guide",
            "cherno guide --no-apply",
            "cherno acquire --apply",
            "cherno acquire --no-apply --apply",
            "cherno acquire --apply --no-apply",
            "cherno acquire --no-apply --exposure-time 5 --apply",
            "cherno acquire --no-apply --exposure-time --apply",
            "cherno acquire --no-apply --exposure-time inf",
            "cherno acquire --exposure-time 5",
            "lcotcc target 10,20",
            "lcotcc offset arc 1,1",
            "lcotcc off arc 1,1",
            "lcotcc sec move 1",
            "guider on",
            "sop gotoField",
            "hub startNubs tcc",
            "perms unlock tcc",
        ] {
            assert!(!is_allowed(command), "{command}");
        }
    }

    #[test]
    fn does_not_allow_moving_the_robots() {
        for command in [
            "jaeger goto 10 0 180",
            "jaeger home",
            "jaeger configuration execute",
            "jaeger configuration load 1",
            "jaeger unwind",
            "jaeger explode 5",
            "jaeger trajectory file",
            "jaeger talk 30 10",
            "jaeger fvc loop",
            "jaeger fvc expose loop",
            "jaeger fvc led 10",
            "jaeger ieb fbi led1 led2 5",
            "jaeger led on",
            "jaeger speed 10 1000 1000",
            "jaeger initialise",
            "jaeger unlock",
            "jaeger power on",
            "jaeger power off",
            "jaeger ieb enable",
            "jaeger alerts reset",
            "jaeger snapshot file",
            "jaeger status stop",
            "jaeger stop now",
            "jaeger",
        ] {
            let error = check(&manifest(&[]), "APO", command).unwrap_err();
            assert!(error.to_string().contains("robots"), "{error}");
        }
    }

    #[test]
    fn what_moves_everything_needs_all_the_permissions() {
        let manifest = manifest(&[Permission::Axes, Permission::Robots]);
        let is_allowed =
            |command, granted: &[_]| check_with(&manifest, "APO", command, granted).is_ok();
        let both = [Permission::Axes, Permission::Robots];
        for command in ["hal goto-field", "hal script run x"] {
            assert!(
                !is_allowed(command, &[Permission::Axes]),
                "{command}"
            );
            assert!(
                !is_allowed(command, &[Permission::Robots]),
                "{command}"
            );
            assert!(is_allowed(command, &both), "{command}");
        }
        // Each one does not give the other.
        assert!(!is_allowed(
            "tcc offset arc 1,1",
            &[Permission::Robots]
        ));
        assert!(!is_allowed("jaeger home", &[Permission::Axes]));
        assert!(!is_allowed("mcp sem_take", &both));
    }

    #[test]
    fn does_not_allow_sending_commands_via_other_actors() {
        let manifest = Manifest {
            actors: vec!["apogeeql".into()],
            ..Manifest::example()
        };
        check(&manifest, "APO", "apogeeql update").unwrap();
        for command in [
            "apogeeql passAlong actor=tcc cmd=\"axis stop\"",
            "apogeeql PASSALONG actor=mcp cmd=sem_take",
            "apogeeql ql passAlong",
        ] {
            assert!(
                check(&manifest, "APO", command).is_err(),
                "{command}"
            );
        }
    }

    /// Those who write scripts use this file to know what they can send.
    #[test]
    fn agrees_with_the_documented_commands() {
        let documented = include_str!("../../../packages/boson-script/commands.txt");
        let (allowed, not_allowed) = documented.split_once("[not allowed]").unwrap();
        let (_, allowed) = allowed.split_once("[allowed]").unwrap();
        for (section, is_allowed) in [(allowed, true), (not_allowed, false)] {
            let commands: Vec<_> = section
                .lines()
                .filter(|line| !line.is_empty() && !line.starts_with('#'))
                .collect();
            assert!(commands.len() > 10);
            for command in commands {
                let manifest = Manifest {
                    actors: vec![command.split(' ').next().unwrap().into()],
                    ..Manifest::example()
                };
                let result = check(&manifest, "APO", command);
                assert_eq!(result.is_ok(), is_allowed, "{command}");
            }
        }
    }

    /// To add an actor to the configuration check first what it can move.
    #[test]
    fn all_the_actors_have_been_reviewed() {
        const CANNOT_MOVE: [&str; 11] = [
            "alerts",
            "apo",
            "apogee",
            "apogeebpr",
            "apogeecal",
            "apogeefpi",
            "boss",
            "fliswarm",
            "hartmann",
            "lcolamps",
            "yao",
        ];
        let defaults: serde_json::Value =
            serde_json::from_str(include_str!("../defaults.json")).unwrap();
        for actors in defaults["actors"].as_object().unwrap().values() {
            for actor in actors.as_array().unwrap() {
                let actor = actor.as_str().unwrap();
                assert_ne!(
                    CANNOT_MOVE.contains(&actor),
                    !restrictions(actor).is_empty(),
                    "{actor}"
                );
            }
        }
    }

    #[test]
    fn does_not_allow_taking_the_semaphore() {
        for command in ["mcp sem_take", "mcp SEM_STEAL", "mcp sem_give"] {
            let error = check(&manifest(&[]), "APO", command).unwrap_err();
            assert!(error.to_string().contains("semaphore"), "{error}");
        }
    }

    #[test]
    fn a_permission_must_be_both_requested_and_granted() {
        let command = "tcc offset arc 1,1";
        for (requested, granted, expected) in [
            (vec![], vec![], false),
            (vec![Permission::Axes], vec![], false),
            (vec![], vec![Permission::Axes], false),
            (
                vec![Permission::Semaphore],
                vec![Permission::Axes],
                false,
            ),
            (
                vec![Permission::Axes],
                vec![Permission::Axes],
                true,
            ),
        ] {
            let result = check_with(&manifest(&requested), "APO", command, &granted);
            assert_eq!(result.is_ok(), expected);
        }
    }

    #[test]
    fn asking_for_the_semaphore_is_not_enough() {
        let manifest = manifest(&[Permission::Axes, Permission::Robots, Permission::Semaphore]);
        for command in ["mcp sem_take", "mcp SEM_STEAL", "mcp sem_give"] {
            let error = check(&manifest, "APO", command).unwrap_err();
            assert!(error.to_string().contains("semaphore"), "{error}");
        }
    }

    #[test]
    fn grants_moving_the_telescope_and_the_robots_to_those_that_ask() {
        let axes = [Permission::Axes];
        let robots = [Permission::Robots];
        let both = [Permission::Axes, Permission::Robots];
        for (command, needed) in [
            ("tcc offset arc 0.0, 0.015", &axes[..]),
            ("jaeger unlock", &robots),
            ("jaeger explode 10", &robots),
            ("jaeger explode --one 123 5", &robots),
            ("jaeger goto 123 10 170", &robots),
            ("jaeger unwind", &robots),
            ("hal script run eveningcals", &both),
        ] {
            for requested in [&[][..], &axes, &robots, &both] {
                let expected = needed.iter().all(|needed| requested.contains(needed));
                let result = check(&manifest(requested), "APO", command);
                assert_eq!(
                    result.is_ok(),
                    expected,
                    "{command} with {requested:?}"
                );
            }
        }
    }
}
