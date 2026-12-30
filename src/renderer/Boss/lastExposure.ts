/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: lastExposure.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The exposure in the title of the panel. The back-end gets the flavours from the commands
// that boson has seen (`exposures.rs`), since the actors do not send them.

import type { Keyword } from 'renderer/api';
import { getNumber, getString } from 'renderer/keywords';
import { FLAVOURS } from './expose';

/**
 * The number, as the actor will send it or null if it is not known, and the flavour of the
 * exposure that started last.
 */
export const CURRENT_KEYWORD = 'boson.bossCurrent';
/** The number, as sent by the actor, and the flavour of the last exposure that was read. */
export const LAST_KEYWORD = 'boson.bossLast';

const NAMES: Record<string, string> = FLAVOURS;

function getFlavourName(flavour: string | undefined) {
  return NAMES[flavour ?? ''] ?? '?';
}

/**
 * While exposing. The keyword must be current. The offset is what has to be added to the number
 * sent by the actor to get that of the files.
 */
export function formatCurrent(
  number: number | undefined,
  current: Keyword | undefined,
  offset = 0
) {
  const flavour = getFlavourName(getString(current, 1));
  if (number === undefined && flavour === '?') return 'Current: ?';
  return `Current: ${number === undefined ? '?' : number + offset} (${flavour})`;
}

/** The last exposure that was read, or undefined if it is not known. */
export function formatLast(
  number: number | undefined,
  last: Keyword | undefined,
  offset = 0
) {
  if (number === undefined) return undefined;
  // boson may not have seen the last one.
  const flavour = getNumber(last) === number ? getString(last, 1) : undefined;
  return `Last: ${number + offset} (${getFlavourName(flavour)})`;
}
