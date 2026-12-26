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

use crate::connection::{ConnectionSettings, Server};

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
                let is_default = settings.user == DEFAULT_USER
                    && matches!(settings.server, Server::RabbitMq { .. });
                is_default.then(|| DEFAULT_USER.to_string())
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
        server,
    } = settings;
    match server {
        Server::RabbitMq { .. } => format!("{observatory}/{user}@{host}:{port}"),
        // The password is for the program and the user can be anything.
        Server::Tron { program } => {
            let program = program.to_lowercase();
            format!("{observatory}/tron:{program}@{host}:{port}")
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn settings(user: &str, server: Server) -> ConnectionSettings {
        ConnectionSettings {
            observatory: "APO".into(),
            user: user.into(),
            host: "localhost".into(),
            port: 1234,
            server,
        }
    }

    #[test]
    fn accounts_depend_on_the_server() {
        let rabbitmq = Server::RabbitMq {
            virtual_host: "/".into(),
            exchange: "sdss_exchange".into(),
        };
        // Changing this would make boson forget the passwords.
        assert_eq!(
            account(&settings("me", rabbitmq)),
            "APO/me@localhost:1234"
        );

        let tron = |program: &str| Server::Tron {
            program: program.into(),
        };
        assert_eq!(
            account(&settings("me", tron("APO"))),
            "APO/tron:apo@localhost:1234"
        );
        assert_eq!(
            account(&settings("me", tron("apo"))),
            account(&settings("other", tron("APO")))
        );
    }
}
