/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: commands.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { LampId } from './status';

/** The names of the lamps in the commands of the MCP (`comm.c`), which STUI also uses. */
const COMMANDS: Record<LampId, string> = {
  ff: 'ffl',
  ne: 'ne',
  hgcd: 'hgcd',
  uv: 'uv',
  wht: 'wht',
};

export function getLampCommand(lamp: LampId, on: boolean) {
  return `mcp ${COMMANDS[lamp]}_${on ? 'on' : 'off'}`;
}

export function getPetalsCommand(open: boolean) {
  return `mcp ffs_${open ? 'open' : 'close'}`;
}

/** Tells the MCP that the operators know that it has restarted. */
export const ACKNOWLEDGE_COMMAND = 'mcp iack';
