/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: filter.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Reply, ReplyCode } from 'renderer/api';
import type { LogConfig, LogMode } from './LogConfigContext';

/** The part of the configuration that affects which replies are shown. */
export type FilterConfig = Pick<
  LogConfig,
  | 'mode'
  | 'codes'
  | 'actors'
  | 'searchText'
  | 'searchShowMatched'
  | 'searchUseRegEx'
>;

/** The level under which each code is shown. */
export function getLevel(code: ReplyCode) {
  switch (code) {
    case 's':
    case '>':
    case ':':
      return 'i';
    case 'f':
    case '!':
      return 'e';
    default:
      return code;
  }
}

export function isValidRegEx(text: string) {
  try {
    return Boolean(new RegExp(text));
  } catch {
    return false;
  }
}

/** Returns a function that decides if a text matches the search. */
function createSearch(config: FilterConfig): (text: string) => boolean {
  const { searchText, searchShowMatched, searchUseRegEx } = config;

  if (!searchText || !searchShowMatched) return () => true;

  // Incomplete expressions are searched literally.
  if (searchUseRegEx && isValidRegEx(searchText)) {
    const regEx = new RegExp(searchText);
    return (text) => regEx.test(text);
  }
  return (text) => text.includes(searchText);
}

/**
 * Returns a function that gets the actor to which a command was sent, from the messages
 * with which the hub announces that it starts and ends. Only the first one has the actor,
 * so it must be called with all the replies, in order.
 */
function createGetCommandedActor() {
  /** By the identifier of the command in the hub. */
  const running = new Map<unknown, unknown>();

  return ({ sender, keywords }: Reply) => {
    if (sender !== 'cmds') return undefined;

    if (keywords.CmdQueued) {
      // See `reportQueued` in `tron/Hub/Command/Command.py`.
      const [id, , , , actor] = keywords.CmdQueued;
      running.set(id, actor);
      return actor;
    }

    const id = keywords.CmdDone?.[0];
    const actor = running.get(id);
    running.delete(id);
    return actor;
  };
}

/**
 * Commanders that send commands periodically, by themselves, and that STUI also ignores.
 * `apo` sends the weather to the TCC.
 */
const AUTOMATIC_COMMANDERS = new Set(['apo.apo']);

/** The actor of the hub that returns the last keywords of others, as `keys_<actor>`. */
const KEYS_ACTOR = /^keys(_|$)/;

/** Whether a reply says that a command has been sent, starts, or ends. */
function isCommandState({ code }: Reply) {
  return [':', '>', 's', 'f', '!'].includes(code);
}

/**
 * Returns a function that decides if a reply is shown in a mode. They are those of STUI
 * (see `createMiscFilterFunc` in `TUI/TUIMenu/LogWindow.py`), but here the reply must also
 * match the other filters. It must be called with all the replies, in order, and with the
 * actor from `createGetCommandedActor`.
 */
function createMatchesMode(mode: LogMode) {
  /** Those whose commands are announced by the hub. */
  const announced = new Set<string>();

  return (reply: Reply, commandedActor: unknown) => {
    if (mode === 'all') return true;

    const { sender, commander, mine, internal, keywords } = reply;
    if (sender === 'cmds' && keywords.CmdQueued && commander && !internal) {
      announced.add(commander);
    }

    // The messages that boson adds about its own commands do not have a commander.
    const isFromCommand =
      mine ||
      (commander !== null &&
        !commander.startsWith('.') &&
        !AUTOMATIC_COMMANDERS.has(commander));
    if (!isFromCommand) return false;
    if (KEYS_ACTOR.test(sender)) return false;
    if (typeof commandedActor === 'string' && KEYS_ACTOR.test(commandedActor)) {
      return false;
    }

    switch (mode) {
      case 'commands':
        // The hub also says when they end, with the text of the command.
        return (
          isCommandState(reply) &&
          (mine ||
            sender === 'cmds' ||
            commander === null ||
            !announced.has(commander))
        );
      case 'myCommandsAndReplies':
        return mine;
      default:
        return true;
    }
  };
}

/**
 * Returns a function that decides if a reply must be shown. It must be called with the
 * replies in order. The commands sent to the selected actors are also shown.
 */
export function createFilter(config: FilterConfig, showInternal: boolean) {
  const matchesSearch = createSearch(config);
  const getCommandedActor = createGetCommandedActor();
  const matchesMode = createMatchesMode(config.mode);

  const matchesActors = (reply: Reply, actor: unknown) =>
    config.actors.size === 0 ||
    config.actors.has(reply.sender) ||
    (typeof actor === 'string' && config.actors.has(actor));

  return (reply: Reply) => {
    // First, since they need all the replies.
    const actor = getCommandedActor(reply);
    const isInMode = matchesMode(reply, actor);

    return (
      isInMode &&
      matchesActors(reply, actor) &&
      config.codes.has(getLevel(reply.code)) &&
      (showInternal || !reply.internal) &&
      matchesSearch(reply.text)
    );
  };
}
