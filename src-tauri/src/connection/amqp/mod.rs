/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: mod.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Connection to the SDSS RabbitMQ exchange.
//!
//! Implements the client side of the [CLU](https://github.com/sdss/clu) message
//! protocol. Commands are published to `command.<actor>` and all the actor replies
//! are received by binding a queue to `reply.#`.

mod message;
mod session;

pub use session::{Replies, Session};
