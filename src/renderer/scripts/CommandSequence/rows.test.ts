/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: rows.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { LoopEntry } from 'renderer/scripts/LoopCommands/LoopRunner';
import { getRows } from './rows';

const entry = (text: string, values: Partial<LoopEntry> = {}): LoopEntry => ({
  id: 1,
  date: 0,
  cycle: 1,
  text,
  state: 'succeeded',
  ...values,
});

describe('getRows', () => {
  it('joins the commands with their results', () => {
    const entries = [
      entry('mcp ne_on', { duration: 100 }),
      entry('wait 2', { state: 'running' }),
    ];
    expect(getRows(['mcp ne_on', 'wait 2', 'mcp ne_off'], entries)).toEqual([
      { text: 'mcp ne_on', state: 'succeeded', duration: 100 },
      { text: 'Wait 2 s', state: 'running' },
      { text: 'mcp ne_off' },
    ]);
  });
});
