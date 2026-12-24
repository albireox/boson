/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: secrets.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Storage of passwords in the system keychain.

use std::collections::HashMap;
use std::sync::{Mutex, PoisonError};

use keyring::{Entry, Error};

use crate::amqp::ConnectionSettings;

const SERVICE: &str = "org.sdss.boson";

/// Default account in RabbitMQ. The password is the same as the user.
const DEFAULT_USER: &str = "guest";

/// Passwords, in the keychain and also in memory. The latter is the only copy if there
/// is no keychain, which can happen on Linux.
///
/// The methods can block, for example if the system asks the user for permission.
#[derive(Default)]
pub struct Secrets(Mutex<HashMap<String, String>>);

impl Secrets {
    pub fn get(&self, settings: &ConnectionSettings) -> Option<String> {
        let account = account(settings);

        if let Some(password) = self.cache().get(&account) {
            return Some(password.clone());
        }

        match Entry::new(SERVICE, &account).and_then(|entry| entry.get_password()) {
            Ok(password) => {
                self.cache().insert(account, password.clone());
                Some(password)
            }
            Err(error) => {
                if !matches!(error, Error::NoEntry) {
                    log::warn!("Failed reading the password from the keychain: {error}");
                }
                (settings.user == DEFAULT_USER).then(|| DEFAULT_USER.to_string())
            }
        }
    }

    pub fn set(&self, settings: &ConnectionSettings, password: &str) {
        let account = account(settings);
        if let Err(error) =
            Entry::new(SERVICE, &account).and_then(|entry| entry.set_password(password))
        {
            log::warn!("The password will be forgotten when boson closes: {error}");
        }
        self.cache().insert(account, password.to_string());
    }

    fn cache(&self) -> std::sync::MutexGuard<'_, HashMap<String, String>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Different observatories can be behind the same local port when using a tunnel.
fn account(settings: &ConnectionSettings) -> String {
    let ConnectionSettings {
        observatory,
        user,
        host,
        port,
        ..
    } = settings;
    format!("{observatory}/{user}@{host}:{port}")
}
