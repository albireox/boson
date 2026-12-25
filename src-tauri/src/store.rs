/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: store.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Persistent configuration.
//!
//! The values set by the user are kept in a JSON file and are applied over the defaults
//! in `defaults.json`. Keys are paths separated by dots, for example `connection.host`.
//! The connections to Tron without a user get the name of the user in this computer.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use anyhow::{Context, Result};
use serde::de::DeserializeOwned;
use serde_json::{Map, Value};

const DEFAULTS: &str = include_str!("defaults.json");
/// Changes are written to disk after this time. Moving a window causes many of them.
const SAVE_DELAY: Duration = Duration::from_millis(500);

/// The configuration of the application. Cheap to clone.
#[derive(Clone)]
pub struct Store(Arc<Inner>);

struct Inner {
    path: PathBuf,
    defaults: Value,
    state: Mutex<State>,
    /// Held while writing the file, so that an older version cannot overwrite a newer.
    writing: Mutex<()>,
}

struct State {
    user: Value,
    save_pending: bool,
}

impl Store {
    /// Loads the configuration. An invalid file is set aside and the defaults are used.
    pub fn load(path: &Path) -> Self {
        Self::load_as(path, &system_user())
    }

    fn load_as(path: &Path, system_user: &str) -> Self {
        let mut user = match read(path) {
            Ok(user) => user,
            Err(error) => {
                let backup = path.with_extension("json.invalid");
                log::error!(
                    "Ignoring invalid configuration, now in {}: {error:#}",
                    backup.display()
                );
                if let Err(error) = fs::rename(path, &backup) {
                    log::error!("Failed renaming the configuration: {error}");
                }
                Value::Object(Map::new())
            }
        };

        let mut defaults: Value = serde_json::from_str(DEFAULTS).expect("defaults.json is valid");
        fill_users(&mut defaults, system_user);
        // The profiles were copied here without a user when choosing one in older versions.
        fill_users(&mut user, system_user);

        Self(Arc::new(Inner {
            path: path.to_path_buf(),
            defaults,
            state: Mutex::new(State {
                user,
                save_pending: false,
            }),
            writing: Mutex::new(()),
        }))
    }

    pub fn defaults(&self) -> &Value {
        &self.0.defaults
    }

    /// All the configuration, with the defaults.
    pub fn all(&self) -> Value {
        let mut all = self.0.defaults.clone();
        merge(&mut all, &self.state().user);
        all
    }

    /// The value of a key. Objects are merged with their defaults.
    pub fn get(&self, key: &str) -> Option<Value> {
        let default = lookup(&self.0.defaults, key);
        let state = self.state();
        match (default, lookup(&state.user, key)) {
            (Some(default), Some(user)) => {
                let mut value = default.clone();
                merge(&mut value, user);
                Some(value)
            }
            (default, user) => user.or(default).cloned(),
        }
    }

    /// The value of a key as a specific type, or `None` if it is not valid.
    pub fn get_as<T: DeserializeOwned>(&self, key: &str) -> Option<T> {
        serde_json::from_value(self.get(key)?).ok()
    }

    pub fn set(&self, key: &str, value: Value) {
        let mut state = self.state();
        let mut node = &mut state.user;
        for part in key.split('.') {
            if !node.is_object() {
                *node = Value::Object(Map::new());
            }
            node = &mut node[part];
        }
        *node = value;
        drop(state);
        self.schedule_save();
    }

    /// Removes the value set by the user, which restores the default.
    pub fn delete(&self, key: &str) {
        let (parent, name) = match key.rsplit_once('.') {
            Some((parent, name)) => (format!("/{}", parent.replace('.', "/")), name),
            None => (String::new(), key),
        };
        if let Some(Value::Object(parent)) = self.state().user.pointer_mut(&parent) {
            parent.shift_remove(name);
        }
        self.schedule_save();
    }

    /// Removes all the values set by the user.
    pub fn clear(&self) {
        self.state().user = Value::Object(Map::new());
        self.schedule_save();
    }

    /// Writes the configuration to disk now.
    pub fn save(&self) -> Result<()> {
        let _writing = self
            .0
            .writing
            .lock()
            .unwrap_or_else(PoisonError::into_inner);

        let contents = {
            let mut state = self.state();
            state.save_pending = false;
            serde_json::to_string_pretty(&state.user)?
        };

        // Replace the file in one step so that it is never left half-written.
        let path = &self.0.path;
        let temporary = path.with_extension("json.tmp");
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        fs::write(&temporary, contents)?;
        fs::rename(&temporary, path).context("failed replacing the configuration file")
    }

    fn schedule_save(&self) {
        let mut state = self.state();
        if state.save_pending {
            return;
        }
        state.save_pending = true;

        let store = self.clone();
        std::thread::spawn(move || {
            std::thread::sleep(SAVE_DELAY);
            if let Err(error) = store.save() {
                log::error!("Failed saving the configuration: {error:#}");
            }
        });
    }

    fn state(&self) -> MutexGuard<'_, State> {
        self.0.state.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

fn read(path: &Path) -> Result<Value> {
    if !path.exists() {
        return Ok(Value::Object(Map::new()));
    }
    let user: Map<String, Value> = serde_json::from_str(&fs::read_to_string(path)?)?;
    Ok(Value::Object(user))
}

/// The name of the user in this computer, or an empty string if it is not known.
fn system_user() -> String {
    ["USER", "LOGNAME"]
        .into_iter()
        .filter_map(|name| std::env::var(name).ok())
        .map(|name| name.trim().to_string())
        .find(|name| !name.is_empty())
        .unwrap_or_default()
}

/// Sets the user of the connections to Tron that have an empty one. There it is only a
/// name, but in RabbitMQ it is an account, which cannot be guessed.
fn fill_users(config: &mut Value, name: &str) {
    let fill = |connection: &mut Value| {
        if connection["serverType"] == "tron" && connection["user"] == "" {
            connection["user"] = name.into();
        }
    };
    if let Some(connection) = config.get_mut("connection") {
        fill(connection);
    }
    if let Some(Value::Object(profiles)) = config.get_mut("profiles") {
        profiles.values_mut().for_each(fill);
    }
}

fn lookup<'a>(value: &'a Value, key: &str) -> Option<&'a Value> {
    key.split('.').try_fold(value, |node, part| node.get(part))
}

/// Updates `base` with the values in `other`. Only objects are merged.
fn merge(base: &mut Value, other: &Value) {
    match (base, other) {
        (Value::Object(base), Value::Object(other)) => {
            for (key, value) in other {
                merge(
                    base.entry(key.clone()).or_insert(Value::Null),
                    value,
                );
            }
        }
        (base, other) => *base = other.clone(),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn defaults_can_be_overridden_and_restored() {
        let dir = tempfile::tempdir().unwrap();
        let store = Store::load(&dir.path().join("config.json"));
        assert_eq!(store.get("connection.port"), Some(json!(9877)));

        store.set("connection.port", json!(1234));
        assert_eq!(store.get_as::<u16>("connection.port"), Some(1234));
        assert_eq!(
            store.get("connection").unwrap()["host"],
            json!("sdss5-hub.apo.nmsu.edu")
        );
        assert_eq!(store.all()["connection"]["port"], json!(1234));

        store.delete("connection.port");
        assert_eq!(store.get("connection.port"), Some(json!(9877)));
        store.delete("does.not.exist");
        assert_eq!(store.get("does.not.exist"), None);
    }

    #[test]
    fn sets_new_and_nested_keys() {
        let dir = tempfile::tempdir().unwrap();
        let store = Store::load(&dir.path().join("config.json"));

        store.set("log.config.1", json!({ "codes": ["i"] }));
        store.set("log.config.2.codes", json!(["w"]));
        assert_eq!(
            store.get("log.config.1.codes"),
            Some(json!(["i"]))
        );
        assert_eq!(
            store.get("log.config.2.codes"),
            Some(json!(["w"]))
        );

        store.delete("log");
        assert_eq!(store.get("log.config"), None);
    }

    #[test]
    fn persists_only_user_values() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("sub/config.json");

        let store = Store::load(&path);
        store.set("interface.mode", json!("dark"));
        store.save().unwrap();

        let saved: Value = serde_json::from_str(&fs::read_to_string(&path).unwrap()).unwrap();
        assert_eq!(saved, json!({ "interface": { "mode": "dark" } }));
        assert_eq!(
            Store::load(&path).get("interface.mode"),
            Some(json!("dark"))
        );
    }

    #[test]
    fn tron_connections_use_the_name_of_the_system_user() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("config.json");
        let user = |key: &str| Store::load_as(&path, "me").get(key);

        for profile in ["APO", "LCO", "APO Tunnel", "LCO Tunnel"] {
            assert_eq!(
                user(&format!("profiles.{profile}.user")),
                Some(json!("me"))
            );
        }
        assert_eq!(user("connection.user"), Some(json!("me")));

        let write = |server_type: &str, user: &str| {
            let connection = json!({ "serverType": server_type, "user": user });
            let config = json!({ "connection": connection });
            fs::write(&path, config.to_string()).unwrap();
        };
        write("tron", "");
        assert_eq!(user("connection.user"), Some(json!("me")));
        write("tron", "other");
        assert_eq!(user("connection.user"), Some(json!("other")));
        // It is an account in RabbitMQ.
        write("rabbitmq", "");
        assert_eq!(user("connection.user"), Some(json!("")));

        // Ignores values that are not valid.
        fs::write(
            &path,
            r#"{ "connection": 1, "profiles": { "a": null } }"#,
        )
        .unwrap();
        assert_eq!(user("connection"), Some(json!(1)));
    }

    #[test]
    fn default_connection_is_one_of_the_profiles() {
        let defaults: Value = serde_json::from_str(DEFAULTS).unwrap();
        let connection = &defaults["connection"];
        let profile = &defaults["profiles"][connection["name"].as_str().unwrap()];

        for (key, value) in profile.as_object().unwrap() {
            assert_eq!(&connection[key], value, "{key}");
        }
    }

    #[test]
    fn invalid_file_is_kept_aside() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("config.json");
        fs::write(&path, "{ not json").unwrap();

        let store = Store::load(&path);
        assert_eq!(&store.all(), store.defaults());
        assert!(dir.path().join("config.json.invalid").exists());
    }
}
