/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: mod.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Connection to the [Tron](https://github.com/sdss/tron) hub.
//!
//! Implements the client side of the protocol used in the port for user interfaces
//! (9877, see `tron/Nubs/TUI.py`), which are lines of text. After logging in, commands
//! are sent as `<id> <actor> <command>` and the hub sends the replies to all the
//! commands as `<commander> <id> <sender> <code> <keywords>`.

mod message;
mod session;

pub use message::{ACTORS_COMMAND, USERS_COMMAND, keywords_command};
pub use session::{Replies, Session};
