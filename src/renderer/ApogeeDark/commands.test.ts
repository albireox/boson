/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: commands.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { getDarkCommands } from './commands';

const getSent = (observatory: string) =>
  getDarkCommands(observatory).filter((command) => command !== 'wait 2');

describe('getDarkCommands', () => {
  it('takes a dark and closes the calibration box', () => {
    expect(getSent('APO')).toEqual([
      'apogeecal allOff',
      'apogee shutter close',
      'apogeecal shutterOpen',
      'apogee expose nreads=3; object=Dark',
      'apogeecal shutterClose',
      'apogeecal allOff',
    ]);
  });

  it('does not use the cold shutter at LCO', () => {
    expect(getSent('LCO')).not.toContain('apogee shutter close');
    expect(getSent('LCO')).toHaveLength(5);
  });

  it('waits between the commands', () => {
    const commands = getDarkCommands('APO');
    expect(commands).toHaveLength(11);
    expect(commands.at(-1)).toBe('apogeecal allOff');
  });
});
