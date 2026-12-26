/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: focus.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The commands that change the focus of the secondary mirror at APO. See `set focus` in
// `tccCmdParser.py`, in tcc. The increments are those of STUI (`TCC/FocusWindow.py`).

import { isValidNumber } from 'renderer/Collimate/commands';

/** In microns. */
export const INCREMENTS = [10, 25, 50, 100];
export const DEFAULT_INCREMENT = 50;

/** Replaces the focus offset, in microns. `undefined` if it is not a number. */
export function getSetFocusCommand(text: string) {
  if (!isValidNumber(text)) return undefined;
  // The TCC reports it with four decimals.
  return `tcc set focus=${Number(Number(text).toFixed(4))}`;
}

/** Adds some microns, which can be negative, to the focus offset. */
export function getMoveFocusCommand(increment: number) {
  return `tcc set focus=${increment}/incremental`;
}
