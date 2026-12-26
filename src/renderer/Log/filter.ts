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

/** Returns a function that decides if a reply must be shown. */
export function createFilter(config: FilterConfig, showInternal: boolean) {
  const matchesSearch = createSearch(config);

  return (reply: Reply) =>
    config.codes.has(getLevel(reply.code)) &&
    (showInternal || !reply.internal) &&
    (config.actors.size === 0 || config.actors.has(reply.sender)) &&
    matchesSearch(reply.text);
}
