/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: types.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Setting } from 'boson-script';

// Types exchanged with the backend. See src-tauri/src/connection/types.rs.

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

export type ServerType = 'rabbitmq' | 'tron';

export interface ConnectionSettings {
  serverType: ServerType;
  observatory: string;
  user: string;
  host: string;
  port: number;
  /** Only for RabbitMQ. */
  virtualHost: string;
  /** Only for RabbitMQ. */
  exchange: string;
  /** Account in the hub. Only for Tron. */
  program: string;
  /** The web server with the files created by the actors. */
  httpHost: string;
  httpPort: number;
}

/** CLU and Tron message codes, and `s` for the commands sent by boson. */
export type ReplyCode = 's' | '>' | 'd' | 'i' | 'w' | 'e' | '!' | 'f' | ':';

/** See `src-tauri/src/updates.rs`. */
export type UpdateStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'available'; version: string }
  /** The progress is a percentage, or `null` if it is not known. */
  | { state: 'installing'; version: string; progress: number | null }
  /** The update could not be installed. */
  | { state: 'failed'; message: string };

/** What has changed in a version of boson. The notes are Markdown. */
export interface ReleaseNotes {
  version: string;
  notes: string;
}

/** A reply from an actor. It does not depend on the type of server. */
export interface Reply {
  /** Increases with each reply. */
  id: number;
  /** UNIX time, in milliseconds, at which boson received the reply. */
  date: number;
  sender: string;
  /** Who sent the command that this replies to, if any. */
  commander: string | null;
  /** Unique among the commands of all the users. */
  commandId: string | null;
  code: ReplyCode;
  internal: boolean;
  /** Whether it is about a command sent by this instance of boson. */
  mine: boolean;
  /** The values of each keyword. Empty if the keyword does not have a value. */
  keywords: Record<string, unknown[]>;
  text: string;
}

/** A value of a keyword. */
export interface Keyword {
  /** Increases with each value that boson receives, for any keyword. */
  id: number;
  /** UNIX time, in milliseconds, at which boson received it. */
  date: number;
  /**
   * Whether it is a copy of a value sent before boson connected. It is not known when, and
   * `date` is that of the copy.
   */
  isCopy?: boolean;
  /**
   * The last time that a copy confirmed that this is still the value, if any. `date` is
   * still when the actor sent it. To know if it is reliable use `useIsCurrent`.
   */
  confirmedAt?: number;
  /** `<actor>.<keyword>`. */
  name: string;
  values: unknown[];
  /** Who sent the command that this replies to, if any. */
  commander: string | null;
  code: ReplyCode;
}

/** The keywords that have changed since the last time. */
export interface KeywordChanges {
  /** To request the next changes. */
  lastId: number;
  /** Whether the previous values are from another server, and have to be forgotten. */
  isReset: boolean;
  keywords: Keyword[];
}

export interface CommandResult {
  commandId: string;
  succeeded: boolean;
  error: string | null;
  /** Whether it is certain that no actor received it. */
  rejected: boolean;
}

/** An external script. See `src-tauri/src/scripts/mod.rs`. */
export interface ScriptInfo {
  name: string;
  /** Where it can be used. Empty if it is in all of them. */
  observatories: string[];
  settings: Record<string, Setting>;
  /** The address of the code. */
  url: string;
}

/** The settings of an external script. */
export interface ScriptSettings {
  /** The label of its window. */
  label: string;
  name: string;
  settings: Record<string, Setting>;
}

export interface ChatStatus {
  /** Messages of other users received while the user was not looking at the chat. */
  unread: number;
  /** Whether the chat has its own window, instead of a tab in the main one. */
  isWindowOpen: boolean;
}
