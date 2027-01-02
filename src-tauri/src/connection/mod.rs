/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: mod.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Connection to the server that relays the messages between boson and the actors.
//!
//! There are two types of servers: the SDSS RabbitMQ exchange ([`amqp`]) and the Tron
//! hub ([`tron`]). Each one has its own [`session`], which converts the messages to an
//! [`ActorReply`](types::ActorReply). Nothing outside those two modules depends on
//! which one is used.
//!
//! This module does not depend on Tauri; the application is notified of changes via the
//! callback passed to [`Client::new`].

mod amqp;
mod client;
mod exposures;
mod fvc;
mod keywords;
mod session;
mod session_log;
mod tron;
mod types;

pub use client::{Alternative, Client, Event, GetAlternatives};
pub use keywords::{Keyword, KeywordChanges};
pub use session_log::Snapshot;
pub use types::{
    CommandResult, ConnectionSettings, ConnectionState, ConnectionStatus, Keywords, Reply,
    ReplyCode, Server,
};
