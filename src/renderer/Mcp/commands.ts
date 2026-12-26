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

/**
 * Take the semaphore, even if someone else has it, and give it back to the TCC
 * (`sem_steal_cmd` and `sem_give_cmd` in `comm.c`). For the MCP the owner is the
 * connection of the hub, and not the user, so anyone in the hub can give it back.
 */
export const STEAL_COMMAND = 'mcp sem_steal';
export const GIVE_COMMAND = 'mcp sem_give';

/** Tells the MCP that the operators know that it has restarted. */
export const ACKNOWLEDGE_COMMAND = 'mcp iack';
