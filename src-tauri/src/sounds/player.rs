/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: player.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Plays sound files in the default output of the computer.

use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::time::{Duration, Instant};
use std::{fs, thread};

use anyhow::{Context, Result, ensure};
use rodio::cpal::BufferSize;
use rodio::{Decoder, DeviceSinkBuilder, DeviceSinkError, MixerDeviceSink};

const POLL_INTERVAL: Duration = Duration::from_millis(100);
/// How long the output is kept open after the last sound.
const IDLE_TIME: Duration = Duration::from_secs(1);

/// A file and its volume, which is a factor for the amplitude.
type Sound = (PathBuf, f32);

pub struct Player(Sender<Sound>);

impl Player {
    pub fn new() -> Self {
        let (sender, receiver) = mpsc::channel();
        thread::spawn(move || run(&receiver));
        Self(sender)
    }

    /// Plays a file. It does not wait for those that are already playing.
    pub fn play(&self, path: PathBuf, volume: f32) {
        if self.0.send((path, volume)).is_err() {
            log::error!("The thread that plays the sounds is not running.");
        }
    }
}

/// The output is only open while there are sounds. Otherwise it would use the processor,
/// and would not follow the changes of the default output.
fn run(receiver: &Receiver<Sound>) {
    while let Ok(sound) = receiver.recv() {
        if let Err(error) = play_until_idle(&sound, receiver) {
            log::warn!("Failed playing {}: {error:#}", sound.0.display());
        }
    }
}

fn play_until_idle(sound: &Sound, receiver: &Receiver<Sound>) -> Result<()> {
    let mut output = open_output().context("there is no sound output")?;
    output.log_on_drop(false);

    let mut playing = vec![start(&output, &sound.0, sound.1)?];
    let mut last = Instant::now();
    while last.elapsed() < IDLE_TIME {
        match receiver.recv_timeout(POLL_INTERVAL) {
            Ok((path, volume)) => match start(&output, &path, volume) {
                Ok(player) => playing.push(player),
                Err(error) => log::warn!("Failed playing {}: {error:#}", path.display()),
            },
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => break,
        }
        playing.retain(|player| !player.empty());
        if !playing.is_empty() {
            last = Instant::now();
        }
    }
    Ok(())
}

/// The size of the buffer that `rodio` uses is too large for some devices, such as
/// Bluetooth headphones. Those can choose their own.
fn open_output() -> Result<MixerDeviceSink, DeviceSinkError> {
    DeviceSinkBuilder::from_default_device()?
        .open_stream()
        .or_else(|_| {
            DeviceSinkBuilder::from_default_device()?
                .with_buffer_size(BufferSize::Default)
                .open_stream()
        })
}

/// The sound stops if the returned value is dropped.
fn start(output: &MixerDeviceSink, path: &Path, volume: f32) -> Result<rodio::Player> {
    let player = rodio::Player::connect_new(output.mixer());
    player.set_volume(volume);
    player.append(Decoder::new(Cursor::new(fs::read(path)?))?);
    Ok(player)
}

/// Checks that the contents of a file can be played.
pub fn check(data: Vec<u8>) -> Result<()> {
    let mut samples = Decoder::new(Cursor::new(data))?;
    ensure!(samples.next().is_some(), "it is empty");
    Ok(())
}
