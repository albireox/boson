/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: mod.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Sounds played when something happens, such as the end of an exposure. The files are
//! part of the application, or have been added by the user.

mod events;
mod player;

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use anyhow::{Context, Result, ensure};
use events::EventDetector;
pub use events::SoundEvent;
use player::Player;
use serde::Deserialize;

use crate::connection::Reply;
use crate::store::Store;

/// Minimum time between two sounds for the same type of event. When a command fails it is
/// frequent that those that sent it also fail.
const MIN_INTERVAL: Duration = Duration::from_secs(1);
const EXTENSIONS: [&str; 2] = ["wav", "mp3"];
const MAX_SIZE: usize = 10 * 1024 * 1024;

#[derive(Default, Deserialize)]
#[serde(default)]
struct AudioConfig {
    /// `on`, `minimal`, `chat`, or `off`.
    mode: String,
    muted: bool,
    /// Percentage.
    volume: Option<f32>,
    /// The events with a sound in the `minimal` mode.
    minimal: Vec<String>,
    /// The file for each event. Empty if it does not have a sound.
    sounds: HashMap<String, String>,
}

impl AudioConfig {
    /// The factor for the amplitude. It is quadratic, since the ear is not linear.
    fn amplitude(&self) -> f32 {
        (self.volume.unwrap_or(100.0).clamp(0.0, 100.0) / 100.0).powi(2)
    }

    fn sound(&self, event: SoundEvent) -> Option<&str> {
        let is_on = match self.mode.as_str() {
            "off" => false,
            "chat" => event == SoundEvent::Message,
            "minimal" => self.minimal.iter().any(|name| name == event.name()),
            _ => true,
        };
        self.sounds
            .get(event.name())
            .map(String::as_str)
            .filter(|name| is_on && !self.muted && !name.is_empty())
    }
}

pub struct Sounds {
    store: Store,
    files: SoundFiles,
    player: Player,
    state: Mutex<State>,
}

#[derive(Default)]
struct State {
    detector: EventDetector,
    played: HashMap<SoundEvent, Instant>,
}

impl Sounds {
    /// `included` is the directory with the files that are part of the application, and
    /// `added` the one for those of the user.
    pub fn new(store: Store, included: PathBuf, added: PathBuf) -> Self {
        Self {
            store,
            files: SoundFiles { included, added },
            player: Player::new(),
            state: Mutex::default(),
        }
    }

    pub fn files(&self) -> &SoundFiles {
        &self.files
    }

    /// Plays the sounds for the new replies.
    pub fn process(&self, replies: &[Reply]) {
        let events: Vec<_> = {
            let mut state = self.state.lock().unwrap_or_else(PoisonError::into_inner);
            replies
                .iter()
                .filter_map(|reply| state.detector.detect(reply))
                .collect()
        };
        for event in events {
            self.play_event(event);
        }
    }

    /// Forgets the state of the actors, which can change while there is no connection.
    pub fn reset(&self) {
        let mut state = self.state.lock().unwrap_or_else(PoisonError::into_inner);
        state.detector = EventDetector::default();
    }

    /// Plays a file, even if the sounds are muted.
    pub fn play(&self, name: &str) -> Result<()> {
        let config: AudioConfig = self.store.get_as("audio").unwrap_or_default();
        self.player.play(self.files.find(name)?, config.amplitude());
        Ok(())
    }

    /// Plays the sound for an event, if it has one and the sounds are not muted.
    pub fn play_event(&self, event: SoundEvent) {
        let config: AudioConfig = self.store.get_as("audio").unwrap_or_default();
        let Some(name) = config.sound(event) else {
            return;
        };

        let now = Instant::now();
        {
            let mut state = self.state.lock().unwrap_or_else(PoisonError::into_inner);
            let last = state.played.get(&event);
            if last.is_some_and(|last| now.duration_since(*last) < MIN_INTERVAL) {
                return;
            }
            state.played.insert(event, now);
        }

        if let Err(error) = self.play(name) {
            log::warn!("Failed playing the sound for {event:?}: {error:#}");
        }
    }
}

pub struct SoundFiles {
    included: PathBuf,
    added: PathBuf,
}

impl SoundFiles {
    /// The names of all the files. Those added by the user are at the end.
    pub fn list(&self) -> Vec<String> {
        let mut names = list_directory(&self.included);
        for name in list_directory(&self.added) {
            if !names.contains(&name) {
                names.push(name);
            }
        }
        names
    }

    fn find(&self, name: &str) -> Result<PathBuf> {
        ensure!(
            is_valid_name(name),
            "{name:?} is not a valid sound"
        );
        [&self.included, &self.added]
            .into_iter()
            .map(|directory| directory.join(name))
            .find(|path| path.is_file())
            .with_context(|| format!("the sound {name} does not exist"))
    }

    /// Adds a copy of a file.
    pub fn add(&self, name: &str, data: Vec<u8>) -> Result<()> {
        ensure!(
            is_valid_name(name),
            "{name} is not a WAV or MP3 file"
        );
        ensure!(self.find(name).is_err(), "{name} already exists");
        ensure!(data.len() <= MAX_SIZE, "{name} is too large");
        player::check(data.clone()).with_context(|| format!("{name} cannot be played"))?;

        fs::create_dir_all(&self.added)?;
        fs::write(self.added.join(name), data)?;
        Ok(())
    }
}

fn list_directory(directory: &Path) -> Vec<String> {
    let mut names: Vec<_> = fs::read_dir(directory)
        .into_iter()
        .flatten()
        .filter_map(|entry| entry.ok()?.file_name().into_string().ok())
        .filter(|name| is_valid_name(name))
        .collect();
    names.sort_by_key(|name| name.to_lowercase());
    names
}

/// Whether it is the name of a sound file, without a directory.
fn is_valid_name(name: &str) -> bool {
    let has_extension = Path::new(name)
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| EXTENSIONS.contains(&extension.to_lowercase().as_str()));
    has_extension && !name.starts_with('.') && !name.contains(['/', '\\', '\0'])
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn included() -> PathBuf {
        Path::new(env!("CARGO_MANIFEST_DIR")).join("sounds")
    }

    fn files(added: &Path) -> SoundFiles {
        SoundFiles {
            included: included(),
            added: added.to_path_buf(),
        }
    }

    const EVENTS: [SoundEvent; 7] = [
        SoundEvent::Error,
        SoundEvent::Alert,
        SoundEvent::SlewStart,
        SoundEvent::SlewEnd,
        SoundEvent::ExposureStart,
        SoundEvent::ExposureEnd,
        SoundEvent::Message,
    ];

    #[test]
    fn default_sounds_exist() {
        let dir = tempfile::tempdir().unwrap();
        let store = Store::load(&dir.path().join("config.json"));
        let config: AudioConfig = store.get_as("audio").unwrap();
        for event in EVENTS {
            let name = config.sound(event).unwrap();
            assert!(files(dir.path()).find(name).is_ok(), "{name}");
        }
    }

    #[test]
    fn included_sounds_can_be_played() {
        let dir = tempfile::tempdir().unwrap();
        let files = files(dir.path());
        let names = files.list();
        assert!(names.len() > 30);
        for name in names {
            let data = fs::read(files.find(&name).unwrap()).unwrap();
            assert!(player::check(data).is_ok(), "{name}");
        }
    }

    #[test]
    fn modes() {
        let config = |mode: &str, muted: bool| -> AudioConfig {
            serde_json::from_value(json!({
                "mode": mode, "muted": muted, "minimal": ["error"],
                "sounds": { "error": "a.wav", "axis_slew": "b.wav", "axis_halt": "",
                    "message": "c.wav" },
            }))
            .unwrap()
        };
        let sounds = |config: AudioConfig| {
            [
                SoundEvent::Error,
                SoundEvent::SlewStart,
                SoundEvent::SlewEnd,
                SoundEvent::Message,
            ]
            .map(|event| config.sound(event).map(String::from))
        };
        let a = Some("a.wav".to_string());
        let b = Some("b.wav".to_string());
        let c = Some("c.wav".to_string());
        assert_eq!(
            sounds(config("on", false)),
            [a.clone(), b, None, c.clone()]
        );
        assert_eq!(
            sounds(config("minimal", false)),
            [a, None, None, None]
        );
        assert_eq!(
            sounds(config("chat", false)),
            [None, None, None, c]
        );
        assert_eq!(
            sounds(config("chat", true)),
            [None, None, None, None]
        );
        assert_eq!(
            sounds(config("off", false)),
            [None, None, None, None]
        );
        assert_eq!(
            sounds(config("on", true)),
            [None, None, None, None]
        );
    }

    #[test]
    fn volume() {
        let amplitude = |value| -> f32 {
            serde_json::from_value::<AudioConfig>(value)
                .unwrap()
                .amplitude()
        };
        assert_eq!(amplitude(json!({})), 1.0);
        assert_eq!(amplitude(json!({ "volume": 100 })), 1.0);
        assert_eq!(amplitude(json!({ "volume": 50 })), 0.25);
        assert_eq!(amplitude(json!({ "volume": 0 })), 0.0);
        assert_eq!(amplitude(json!({ "volume": 500 })), 1.0);
    }

    #[test]
    fn adds_files() {
        let dir = tempfile::tempdir().unwrap();
        let files = files(&dir.path().join("sounds"));
        let data = fs::read(included().join("click.wav")).unwrap();

        files.add("Mi sonido ñ.WAV", data.clone()).unwrap();
        assert!(files.find("Mi sonido ñ.WAV").is_ok());
        assert_eq!(files.list().last().unwrap(), "Mi sonido ñ.WAV");

        assert!(files.add("Mi sonido ñ.WAV", data.clone()).is_err());
        assert!(files.add("click.wav", data.clone()).is_err());
        assert!(files.add("bad.wav", b"not a sound".to_vec()).is_err());
        for name in [
            "../a.wav",
            "/a.wav",
            "..\\a.wav",
            "a.txt",
            "wav",
            "",
            ".wav",
        ] {
            assert!(files.add(name, data.clone()).is_err(), "{name}");
            assert!(files.find(name).is_err(), "{name}");
        }
    }
}
