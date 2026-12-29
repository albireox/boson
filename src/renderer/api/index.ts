/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: index.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Interface with the backend. See src-tauri/src/commands.rs and lib.rs.

import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { KeywordStore } from './keywords';
import { type Config, Store, type StoreChange } from './store';
import type {
  ChatStatus,
  CommandResult,
  ConnectionSettings,
  ConnectionStatus,
  Keyword,
  KeywordChanges,
  ReleaseNotes,
  Reply,
  ScriptInfo,
  ScriptSettings,
  UpdateStatus,
} from './types';

export type * from './types';

/** The configuration. Only available after calling `loadStore`. */
export let store: Store;

export async function loadStore() {
  // Subscribe first so that no change is lost.
  const early: StoreChange[] = [];
  let loaded = false;
  await listen<StoreChange>('store-changed', ({ payload }) => {
    if (loaded) store.applyChange(payload);
    else early.push(payload);
  });

  const { values, defaults } = await invoke<{
    values: Config;
    defaults: Config;
  }>('store_load');

  store = new Store(values, defaults, {
    set: (key, value) => invoke('store_set', { key, value }),
    delete: (key) => invoke('store_delete', { key }),
    clear: () => invoke('store_clear'),
  });
  loaded = true;
  early.forEach((change) => store.applyChange(change));
}

/** Calls the handler for each event until `unsubscribe` is called. */
function subscribe<T>(event: string, handler: (payload: T) => void) {
  let active = true;
  const ready = listen<T>(event, ({ payload }) => {
    if (active) handler(payload);
  });

  const unsubscribe = () => {
    active = false;
    ready.then((stop) => stop()).catch(console.error);
  };
  return { ready, unsubscribe };
}

/**
 * Calls the handler with the current status, which is what the command returns, and then
 * with each event.
 */
function watchStatus<T>(
  command: string,
  event: string,
  handler: (status: T) => void
) {
  let active = true;
  let changed = false;

  const { ready, unsubscribe } = subscribe<T>(event, (status) => {
    changed = true;
    handler(status);
  });

  ready
    .then(() => invoke<T>(command))
    .then((status) => {
      if (active && !changed) handler(status);
    })
    .catch(console.error);

  return () => {
    active = false;
    unsubscribe();
  };
}

/** Calls the handler with the current status and then each time that it changes. */
export function watchConnectionStatus(
  handler: (status: ConnectionStatus) => void
) {
  return watchStatus('connection_status', 'connection-status', handler);
}

/** Calls the handler with the current status and then each time that it changes. */
export function watchUpdateStatus(handler: (status: UpdateStatus) => void) {
  return watchStatus('update_status', 'update-status', handler);
}

/** What has changed between this version and the available update, newest first. */
export async function getReleaseNotes() {
  return invoke<ReleaseNotes[]>('release_notes');
}

/** Installs the available update, and opens boson again. */
export async function installUpdate() {
  await invoke('install_update');
}

interface RepliesHandlers {
  /** Receives the replies, starting with the ones that the backend has kept. */
  onReplies: (replies: Reply[]) => void;
  onClear: () => void;
}

export function watchReplies({ onReplies, onClear }: RepliesHandlers) {
  let active = true;
  // Replies that arrive before we get the previous ones.
  let early: Reply[] = [];
  let loaded = false;

  const replies = subscribe<Reply[]>('replies', (newReplies) => {
    if (loaded) onReplies(newReplies);
    else early.push(...newReplies);
  });
  const clear = subscribe<null>('clear-replies', () => {
    early = [];
    onClear();
  });

  Promise.all([replies.ready, clear.ready])
    .then(() => invoke<Reply[]>('get_replies'))
    .then((previous) => {
      if (!active) return;
      loaded = true;
      const lastId = previous.at(-1)?.id ?? 0;
      onReplies([...previous, ...early.filter((reply) => reply.id > lastId)]);
    })
    .catch(console.error);

  return () => {
    active = false;
    replies.unsubscribe();
    clear.unsubscribe();
  };
}

/**
 * Connects with the settings in the `connection` section of the configuration. The
 * outcome is reported in the connection status.
 */
export async function connect() {
  await store.settled();
  await invoke('connect');
}

/** Closes the connection or stops trying to connect. */
export async function disconnect() {
  await invoke('disconnect');
}

/** Stores the password of a connection in the keychain. */
export async function setPassword(
  connection: ConnectionSettings,
  password: string
) {
  await invoke('set_password', { connection, password });
}

/**
 * Sends a command, `<actor> <command>`, and waits until it is done. Internal commands
 * are those that the user did not ask for, which are hidden in the log.
 */
export function sendCommand(command: string, { internal = false } = {}) {
  return invoke<CommandResult>('send_command', { command, internal });
}

/** The last values of the keywords used in this window. */
export const keywords = new KeywordStore((names) =>
  invoke<Keyword[]>('watch_keywords', { names })
);

/** Starts updating `keywords`. Call it once, before showing the window. */
export async function watchKeywords() {
  await subscribe<Keyword[]>('keywords', (values) => keywords.add(values))
    .ready;
  watchConnectionStatus((status) => keywords.setConnection(status));
}

/**
 * All the values of a keyword since boson started, oldest first. Only for those in
 * `WITH_HISTORY`, in `src-tauri/src/connection/keywords.rs`. For those in `BY_ELEMENT`
 * only the last values of each element, for example of each positioner.
 */
export function getKeywordHistory(name: string) {
  return invoke<Keyword[]>('keyword_history', { name });
}

/**
 * The last values of all the keywords received after `since`, which is zero the first time
 * and then the `lastId` of the previous changes. Does not request them to the actors.
 */
export function getKeywordChanges(since: number) {
  return invoke<KeywordChanges>('keyword_changes', { since });
}

/**
 * The seconds to add to the clock of the computer to get the UTC time, or `null` if the
 * back-end could not check it with a server. Use `useClock` instead.
 */
export function getClockOffset() {
  return invoke<number | null>('clock_offset');
}

/** Downloads a file created by an actor from the web server of the observatory. */
export function fetchFile(path: string) {
  return invoke<ArrayBuffer>('fetch_file', { path });
}

/** Whether `fetchFile` failed because the file does not exist. See `fetch` in `files.rs`. */
export function isFileMissing(error: unknown) {
  return / 404 /.test(String(error));
}

/** Opens a file created by an actor with the browser. */
export async function openInBrowser(path: string) {
  await invoke('open_in_browser', { path });
}

/** Opens a link to a web page with the browser of the user. */
export async function openLink(url: string) {
  await invoke('open_link', { url });
}

/** Opens an image created by an actor in a new frame of a running DS9. */
export async function openInDs9(path: string) {
  await invoke('open_in_ds9', { path });
}

/** Calls the handler with the current status and then each time that it changes. */
export function watchChatStatus(handler: (status: ChatStatus) => void) {
  return watchStatus('chat_status', 'chat-status', handler);
}

/**
 * Sets whether the main window is showing the tab of the chat. The backend needs it to
 * know which messages are unread.
 */
export async function setChatTabSelected(isSelected: boolean) {
  await invoke('set_chat_tab_selected', { isSelected });
}

/**
 * Sets the height that this window needs to show all its contents. The window cannot be
 * taller, and follows the changes unless the user has made it shorter.
 */
export async function setContentHeight(height: number) {
  await invoke('set_content_height', { height });
}

/**
 * Makes this window as tall as needed to show all its contents, up to the height of the
 * screen, even if the user has made it shorter. Call it when the user opens a section.
 */
export async function showAllContents() {
  await invoke('show_all_contents');
}

/** The names of the sound files. */
export function listSounds() {
  return invoke<string[]>('list_sounds');
}

/** Plays a sound file, even if the sounds are muted. */
export async function playSound(name: string) {
  await invoke('play_sound', { name });
}

/** Adds a sound file, WAV or MP3, to those that can be selected. */
export async function addSound(file: File) {
  const headers = { name: encodeURIComponent(file.name) };
  await invoke('add_sound', await file.arrayBuffer(), { headers });
}

/**
 * Asks the user where to save a text, with a name by default. Returns the name of the file,
 * or `null` if they cancel.
 */
export function saveText(name: string, text: string) {
  return invoke<string | null>('save_text', { name, text });
}

/** Opens or focuses a window. `log` always opens a new log window. */
export function openWindow(name: string) {
  invoke('open_window', { name }).catch(console.error);
}

/** The external script of this window. */
export function getScriptInfo() {
  return invoke<ScriptInfo>('script_info');
}

/** The settings of all the external scripts that have them. */
export function getScriptSettings() {
  return invoke<ScriptSettings[]>('script_settings');
}

/** Fails if the external script of this window cannot send a command. */
export async function checkCommand(command: string) {
  await invoke('check_command', { command });
}

/**
 * Waits some time, in milliseconds. Unlike the timers, it is not delayed if the window is
 * not visible.
 */
export async function sleep(duration: number) {
  await invoke('sleep', { duration });
}
