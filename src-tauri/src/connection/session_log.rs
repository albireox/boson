/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: session_log.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! All the replies received since the connection was opened, to save them in a file.
//!
//! Only the last replies are kept in memory, and the user can clear them, so these are
//! written to a temporary file. It does not have a name, and the system deletes it when boson
//! closes, even if it crashes.

use std::fs::File;
use std::io::{BufWriter, Write};
use std::os::unix::fs::FileExt;
use std::path::{Path, PathBuf};

use anyhow::{Context, Result, bail};
use time::OffsetDateTime;

use super::types::Reply;

const CHUNK_SIZE: usize = 1 << 16;

#[derive(Default)]
pub(super) struct SessionLog {
    /// Where to create the files. Without it nothing is recorded.
    directory: Option<PathBuf>,
    file: Option<BufWriter<File>>,
    name: String,
    /// Why it stopped recording.
    error: Option<String>,
}

impl SessionLog {
    pub(super) fn set_directory(&mut self, directory: PathBuf) {
        self.directory = Some(directory);
    }

    /// Discards the previous replies and starts recording. `date` is the UNIX time in
    /// milliseconds.
    pub(super) fn start(&mut self, observatory: &str, date: i64) {
        let Some(directory) = &self.directory else {
            return;
        };
        self.name = file_name(observatory, date);
        self.file = None;
        self.error = None;
        match std::fs::create_dir_all(directory).and_then(|()| tempfile::tempfile_in(directory)) {
            Ok(file) => self.file = Some(BufWriter::new(file)),
            Err(error) => self.fail(&error),
        }
    }

    pub(super) fn add(&mut self, reply: &Reply) {
        if self.error.is_some() {
            return;
        }
        if let Some(file) = &mut self.file
            && let Err(error) = writeln!(file, "{} {}", format_date(reply.date), reply.text)
        {
            self.fail(&error);
        }
    }

    /// What has been recorded until now.
    pub(super) fn snapshot(&mut self) -> Result<Snapshot> {
        if self.error.is_none()
            && let Some(file) = &mut self.file
            && let Err(error) = file.flush()
        {
            self.fail(&error);
        }
        let Some(file) = &self.file else {
            match &self.error {
                Some(error) => bail!("the logs could not be recorded: {error}"),
                None => bail!("boson has not connected yet, so there are no logs"),
            }
        };
        let file = file.get_ref().try_clone()?;
        Ok(Snapshot {
            length: file.metadata()?.len(),
            file,
            name: self.name.clone(),
            error: self.error.clone(),
        })
    }

    fn fail(&mut self, error: &std::io::Error) {
        log::error!("Failed recording the logs: {error}");
        self.error = Some(error.to_string());
    }
}

/// The part of the log recorded at some point. More replies can be added while it is saved.
pub struct Snapshot {
    file: File,
    length: u64,
    name: String,
    error: Option<String>,
}

impl Snapshot {
    /// The name suggested for the file.
    pub fn name(&self) -> &str {
        &self.name
    }

    /// Writes it to a file, which is replaced if it exists. It blocks. If some replies could
    /// not be recorded it saves the others and returns an error.
    pub fn save(&self, path: &Path) -> Result<()> {
        self.copy(path)
            .with_context(|| format!("cannot write {}", path.display()))?;
        if let Some(error) = &self.error {
            bail!("the file is not complete, since boson could not record all the logs: {error}");
        }
        Ok(())
    }

    fn copy(&self, path: &Path) -> std::io::Result<()> {
        let mut output = File::create(path)?;
        let mut buffer = vec![0; CHUNK_SIZE];
        let mut position = 0;
        while position < self.length {
            let size = (self.length - position).min(CHUNK_SIZE as u64) as usize;
            // Reading in the usual way would also move where the new replies are written.
            self.file.read_exact_at(&mut buffer[..size], position)?;
            output.write_all(&buffer[..size])?;
            position += size as u64;
        }
        output.sync_all()
    }
}

fn to_date(date: i64) -> OffsetDateTime {
    OffsetDateTime::from_unix_timestamp_nanos(i128::from(date) * 1_000_000)
        .unwrap_or(OffsetDateTime::UNIX_EPOCH)
}

/// The UTC date and time, as in `2026-12-26 03:04:05.678`.
fn format_date(date: i64) -> String {
    let date = to_date(date);
    let (hour, minute, second, millisecond) = date.time().as_hms_milli();
    format!(
        "{} {hour:02}:{minute:02}:{second:02}.{millisecond:03}",
        date.date()
    )
}

fn file_name(observatory: &str, date: i64) -> String {
    let date = to_date(date);
    let (hour, minute, second) = date.time().as_hms();
    let observatory: String = observatory
        .chars()
        .filter(char::is_ascii_alphanumeric)
        .collect();
    let separator = if observatory.is_empty() { "" } else { "-" };
    format!(
        "boson{separator}{observatory}-{}T{hour:02}{minute:02}{second:02}.log",
        date.date()
    )
}

#[cfg(test)]
mod tests {
    use super::super::types::{Keywords, ReplyCode};
    use super::*;

    /// 2026-12-26 03:04:05.678
    const DATE: i64 = 1_798_254_245_678;

    fn reply(text: &str) -> Reply {
        Reply {
            id: 0,
            date: DATE,
            sender: "hal".into(),
            commander: None,
            command_id: None,
            code: ReplyCode::Debug,
            internal: true,
            mine: false,
            keywords: Keywords::new(),
            text: text.into(),
        }
    }

    #[test]
    fn saves_everything_since_it_started() {
        let directory = tempfile::tempdir().unwrap();
        let mut log = SessionLog::default();
        log.start("APO", DATE);
        assert!(log.snapshot().is_err());

        log.set_directory(directory.path().join("cache"));
        log.add(&reply("before"));
        assert!(log.snapshot().is_err());

        log.start("APO", DATE);
        log.add(&reply(".hal hal d a=1"));
        let first = log.snapshot().unwrap();
        assert_eq!(first.name(), "boson-APO-2026-12-26T030405.log");
        log.add(&reply(".hal hal i a=2"));

        let path = directory.path().join("saved.log");
        let read = || std::fs::read_to_string(&path).unwrap();
        let line = "2026-12-26 03:04:05.678 .hal hal d a=1\n";
        first.save(&path).unwrap();
        assert_eq!(read(), line);

        // Saving does not change where the next ones are written.
        log.add(&reply(&"x".repeat(CHUNK_SIZE * 2)));
        log.add(&reply("last"));
        log.snapshot().unwrap().save(&path).unwrap();
        let text = read();
        assert_eq!(text.lines().count(), 4);
        assert!(text.starts_with(line));
        assert!(text.ends_with("x\n2026-12-26 03:04:05.678 last\n"));

        log.start("", DATE);
        let empty = log.snapshot().unwrap();
        assert_eq!(empty.name(), "boson-2026-12-26T030405.log");
        empty.save(&path).unwrap();
        assert_eq!(read(), "");
    }

    #[test]
    fn reports_errors() {
        let directory = tempfile::tempdir().unwrap();
        let mut log = SessionLog::default();
        log.set_directory(directory.path().into());
        log.start("LCO", DATE);
        log.add(&reply("first"));
        assert!(log.snapshot().unwrap().save(directory.path()).is_err());

        // It saves what it has.
        log.fail(&std::io::Error::other("disk full"));
        log.add(&reply("second"));
        let path = directory.path().join("saved.log");
        let snapshot = log.snapshot();
        let error = snapshot.unwrap().save(&path).unwrap_err();
        assert!(error.to_string().contains("disk full"));

        let file = directory.path().join("file");
        std::fs::write(&file, "").unwrap();
        log.set_directory(file);
        log.start("LCO", DATE);
        assert!(log.snapshot().is_err());
    }
}
