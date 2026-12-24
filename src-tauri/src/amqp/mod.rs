/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: mod.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Client for the SDSS RabbitMQ exchange.
//!
//! Implements the client side of the [CLU](https://github.com/sdss/clu) message
//! protocol. Commands are published to `command.<actor>` and all the actor replies
//! are received by binding a queue to `reply.#`. This module does not depend on Tauri;
//! the application is notified of changes via the callback passed to [`Client::new`].

mod client;
mod message;
mod session;
mod types;

pub use client::{Client, Event};
pub use types::{
    CommandResult, ConnectionSettings, ConnectionState, ConnectionStatus, Reply, ReplyCode,
};
