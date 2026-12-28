/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: filter.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Reply, ReplyCode } from 'renderer/api';
import type { LogConfig } from './LogConfigContext';

/** The part of the configuration that affects which replies are shown. */
export type FilterConfig = Pick<
  LogConfig,
  'codes' | 'actors' | 'searchText' | 'searchShowMatched' | 'searchUseRegEx'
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
 * Returns a function that decides if a reply must be shown. It must be called with the
 * replies in order. The commands sent to the selected actors are also shown.
 */
export function createFilter(config: FilterConfig, showInternal: boolean) {
  const matchesSearch = createSearch(config);
  const getCommandedActor = createGetCommandedActor();

  const matchesActors = (reply: Reply) => {
    if (config.actors.size === 0) return true;
    const actor = getCommandedActor(reply);
    return (
      config.actors.has(reply.sender) ||
      (typeof actor === 'string' && config.actors.has(actor))
    );
  };

  return (reply: Reply) =>
    // First, since it needs all the replies.
    matchesActors(reply) &&
    config.codes.has(getLevel(reply.code)) &&
    (showInternal || !reply.internal) &&
    matchesSearch(reply.text);
}
