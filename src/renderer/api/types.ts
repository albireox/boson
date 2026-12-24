/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: types.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Types exchanged with the backend. See src-tauri/src/amqp/types.rs.

export type ConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'loginRequired'
  | 'authenticationFailed';

export interface ConnectionStatus {
  state: ConnectionState;
  observatory: string;
  user: string;
  host: string;
  port: number;
  /** UNIX time, in milliseconds. */
  connectedAt: number | null;
  /** Explanation of the last failure. */
  message: string | null;
}

export interface ConnectionSettings {
  observatory: string;
  user: string;
  host: string;
  port: number;
  virtualHost: string;
  exchange: string;
}

/** CLU message codes, and `s` for the commands sent by boson. */
export type ReplyCode = 's' | '>' | 'd' | 'i' | 'w' | 'e' | '!' | 'f' | ':';

export interface Reply {
  /** Increases with each reply. */
  id: number;
  /** UNIX time, in milliseconds, at which boson received the reply. */
  date: number;
  sender: string;
  commandId: string | null;
  code: ReplyCode;
  internal: boolean;
  /** Whether it is about a command sent by this instance of boson. */
  mine: boolean;
  text: string;
}

export interface CommandResult {
  commandId: string;
  succeeded: boolean;
  error: string | null;
}
