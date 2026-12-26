/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: commands.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  getLampCommand,
  getPetalsCommand,
  GIVE_COMMAND,
  STEAL_COMMAND,
} from './commands';
import { LAMP_IDS } from './status';

describe('commands of the MCP', () => {
  it('turns the lamps on and off', () => {
    expect(LAMP_IDS.map((lamp) => getLampCommand(lamp, true))).toEqual([
      'mcp ffl_on',
      'mcp ne_on',
      'mcp hgcd_on',
      'mcp uv_on',
      'mcp wht_on',
    ]);
    expect(getLampCommand('ff', false)).toBe('mcp ffl_off');
  });

  it('opens and closes the petals', () => {
    expect(getPetalsCommand(true)).toBe('mcp ffs_open');
    expect(getPetalsCommand(false)).toBe('mcp ffs_close');
  });

  it('steals and gives the semaphore', () => {
    expect(STEAL_COMMAND).toBe('mcp sem_steal');
    expect(GIVE_COMMAND).toBe('mcp sem_give');
  });
});
