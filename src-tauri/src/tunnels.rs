/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: tunnels.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The tunnels to the other observatory, which are tried when the current one fails. Both
//! usually have the same local port, so the server that replies may not be the one of the
//! profile.

use std::net::IpAddr;

use serde_json::{Value, json};
use tauri::{AppHandle, Manager};

use crate::commands;
use crate::connection::{Alternative, ConnectionSettings};
use crate::secrets::Secrets;
use crate::store::Store;

/// Whether to try the other tunnels.
const TRY_OTHER_KEY: &str = "tunnels.tryOther";

/// The connections to try if `connection`, which is the one in the configuration, fails.
/// Only those with a saved password. It can block while reading it.
pub fn alternatives(app: &AppHandle, connection: &Value) -> Vec<Alternative> {
    let store = app.state::<Store>();
    if !store.get_as(TRY_OTHER_KEY).unwrap_or(true) {
        return Vec::new();
    }
    let profiles = store.get("profiles").unwrap_or_default();

    let mut alternatives = Vec::new();
    for new in other_tunnels(connection, &profiles) {
        let name = new["name"].as_str().unwrap_or_default().to_string();
        let settings: ConnectionSettings = match serde_json::from_value(new.clone()) {
            Ok(settings) => settings,
            Err(error) => {
                log::warn!("Ignoring the profile {name}, which is not valid: {error}");
                continue;
            }
        };
        let password = app.state::<Secrets>().get(&settings);
        let Some(password) = password.filter(|p| !p.is_empty() && !settings.user.is_empty()) else {
            log::info!("Not trying the profile {name} because it does not have a password.");
            continue;
        };

        let message = format!(
            "Could not connect with the tunnel to {}, so boson is using the profile {name}",
            connection["observatory"].as_str().unwrap_or_default()
        );
        let app = app.clone();
        let old = connection.clone();
        let accept = move || {
            let store = app.state::<Store>();
            // The user may be editing the connection, or about to use a different one.
            if store.get("connection").as_ref() != Some(&old) {
                log::info!("Not using the profile {name} because the connection has changed.");
                return false;
            }
            store.set("connection", new);
            // The menu is updated with the status. It cannot be done here, since the client
            // is locked and the main thread may be waiting for it.
            commands::emit_store_change(&app, "connection", None);
            true
        };
        alternatives.push(Alternative {
            settings,
            password,
            message,
            accept: Box::new(accept),
        });
    }
    alternatives
}

/// The connections for the profiles that are a tunnel to a different observatory, if the
/// current one is also a tunnel.
fn other_tunnels(connection: &Value, profiles: &Value) -> Vec<Value> {
    if !is_tunnel(connection) {
        return Vec::new();
    }
    let profiles = profiles.as_object().into_iter().flatten();
    profiles
        .filter(|(_, profile)| is_tunnel(profile))
        .map(|(name, profile)| to_connection(name, profile, &connection["exchange"]))
        .filter(|new| new["observatory"] != connection["observatory"])
        .collect()
}

/// Adds the values that a profile may not have, as `completeProfile` in the front-end, and
/// the exchange, which is the same for all of them.
fn to_connection(name: &str, profile: &Value, exchange: &Value) -> Value {
    let mut connection = json!({
        "name": name,
        "serverType": "rabbitmq",
        "observatory": "APO",
        "user": "",
        "port": 5672,
        "virtualHost": "/",
        "program": "",
        "httpHost": profile["host"],
        "httpPort": 80,
        "exchange": exchange,
    });
    for (key, value) in profile.as_object().into_iter().flatten() {
        connection[key] = value.clone();
    }
    connection
}

/// Whether the server is in this computer, which is where the tunnels are.
fn is_tunnel(connection: &Value) -> bool {
    connection["host"].as_str().is_some_and(|host| {
        host.eq_ignore_ascii_case("localhost")
            || host.parse::<IpAddr>().is_ok_and(|ip| ip.is_loopback())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn defaults() -> Value {
        serde_json::from_str(include_str!("defaults.json")).unwrap()
    }

    fn names(connections: &[Value]) -> Vec<&str> {
        connections
            .iter()
            .map(|connection| connection["name"].as_str().unwrap())
            .collect()
    }

    #[test]
    fn is_enabled_by_default() {
        assert_eq!(defaults()["tunnels"]["tryOther"], true);
    }

    #[test]
    fn finds_the_tunnel_to_the_other_observatory() {
        let defaults = defaults();
        let profiles = &defaults["profiles"];
        let other = |name: &str| other_tunnels(&profiles[name], profiles);

        assert_eq!(names(&other("APO Tunnel")), ["LCO Tunnel"]);
        assert_eq!(names(&other("LCO Tunnel")), ["APO Tunnel"]);
        // These are not tunnels.
        assert!(other("APO").is_empty());
        assert!(other("LCO").is_empty());
    }

    #[test]
    fn completes_the_profiles() {
        let connection = json!({
            "host": "127.0.0.1", "observatory": "LCO", "exchange": "other",
        });
        let profiles = json!({
            "Old": { "host": "LOCALHOST", "user": "me", "port": 1 },
            "Invalid": null,
        });
        let other = other_tunnels(&connection, &profiles);
        assert_eq!(names(&other), ["Old"]);
        assert_eq!(other[0]["httpHost"], "LOCALHOST");
        assert_eq!(other[0]["exchange"], "other");

        let settings: ConnectionSettings = serde_json::from_value(other[0].clone()).unwrap();
        assert_eq!(settings.observatory, "APO");
        assert_eq!(settings.port, 1);
    }

    #[test]
    fn recognises_tunnels() {
        let is_tunnel = |host: &str| is_tunnel(&json!({ "host": host }));
        for host in ["localhost", "127.0.0.1", "127.0.0.2", "::1"] {
            assert!(is_tunnel(host), "{host}");
        }
        for host in ["", "sdss5-hub.lco.cl", "10.0.0.1", "localhost.lco.cl"] {
            assert!(!is_tunnel(host), "{host}");
        }
    }
}
