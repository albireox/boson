/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-30
 *  @Filename: actors.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getStrings } from 'renderer/keywords';

/**
 * The actors that can be selected, in alphabetical order. `connected` is the list of the
 * server, if it has one, and `seen` those that have sent something, which may have been
 * disconnected since then. The selected ones are always included.
 */
export function getActors(
  connected: Keyword | undefined,
  seen: readonly string[],
  selected: ReadonlySet<string>
) {
  const names = getStrings(connected).filter(Boolean);
  return [...new Set([...names, ...seen, ...selected])].toSorted();
}
