/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: sequence.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { CommandResult } from 'renderer/api';
import { runSequence } from './sequence';

describe('exposure sequence', () => {
  async function run(
    fail: string | null,
    { dithering = true, cancel = false, valid = true } = {}
  ) {
    const sent: string[] = [];
    const messages: string[] = [];
    await runSequence({
      dither: () => (dithering ? 'dither' : null),
      expose: () => {
        if (!valid) throw new Error('Must specify number of reads');
        return 'expose';
      },
      send: (command): Promise<CommandResult> => {
        sent.push(command);
        return Promise.resolve({
          commandId: '1',
          succeeded: command !== fail,
          error: command === fail ? 'no' : null,
          rejected: false,
        });
      },
      isCancelled: () => cancel,
      onMessage: (message) => messages.push(message),
    });
    return { sent, last: messages.at(-1) };
  }

  it('dithers and exposes', async () => {
    expect((await run(null)).sent).toEqual(['dither', 'expose']);
    expect((await run(null, { dithering: false })).sent).toEqual(['expose']);
  });

  it('does not expose after a failure or a cancellation', async () => {
    expect(await run('dither')).toEqual({ sent: ['dither'], last: 'no' });
    expect((await run(null, { cancel: true })).sent).toEqual(['dither']);
    expect((await run(null, { valid: false })).sent).toEqual([]);
  });
});
