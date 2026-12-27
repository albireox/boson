/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: calibrations.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  type CalibrationOptions,
  DEFAULT_CALIBRATIONS,
  getCalibrations,
} from './calibrations';

const get = (options: Partial<CalibrationOptions> = {}, version = '6.0.4') =>
  getCalibrations({ ...DEFAULT_CALIBRATIONS, ...options }, version);

const NOTHING = {
  biases: '0',
  darkTime: '0',
  hartmann: false,
  arc: false,
  flats: '0',
};

describe('getCalibrations', () => {
  it('takes all of them by default', () => {
    expect(get()).toEqual({
      errors: {},
      commands: [
        'mcp ffs_close',
        'boss exposure bias',
        'boss exposure dark itime=20',
        'mcp hgcd_on',
        'mcp ne_on',
        'wait 108',
        'hartmann collimate',
        'boss exposure arc itime=4',
        'mcp hgcd_off',
        'mcp ne_off',
        'mcp ffl_on',
        'boss exposure flat itime=25',
        'mcp ffl_off',
      ],
    });
  });

  it('uses the syntax of the version of the actor', () => {
    expect(get({}, '7.0.0').commands).toContain(
      'boss exposure dark --itime 20'
    );
    expect(get({}, '7.0.0').commands).toContain('boss exposure arc --itime 4');
  });

  it('repeats the biases and flats', () => {
    const { commands } = get({ biases: '3', flats: '2', flatTime: '12.5' });
    const count = (text: string) =>
      commands.filter((command) => command === text).length;
    expect(count('boss exposure bias')).toBe(3);
    expect(count('boss exposure flat itime=12.5')).toBe(2);
  });

  it('only turns on the lamps that it needs', () => {
    expect(get({ ...NOTHING, biases: '1' }).commands).toEqual([
      'mcp ffs_close',
      'boss exposure bias',
      'mcp hgcd_off',
      'mcp ne_off',
      'mcp ffl_off',
    ]);
    const { commands } = get({ flatTime: '0', hartmann: false, warmUp: '0' });
    expect(commands).toContain('mcp hgcd_on');
    expect(commands).not.toContain('hartmann collimate');
    expect(commands).not.toContain('mcp ffl_on');
    expect(commands.some((command) => command.startsWith('wait'))).toBe(false);
  });

  it('does nothing if nothing is selected', () => {
    expect(get(NOTHING)).toEqual({ commands: [], errors: {} });
  });

  it.each([
    { biases: '' },
    { biases: '1.5' },
    { darkTime: '902' },
    { darkTime: '-1' },
    { warmUp: 'a' },
    { flats: '101' },
    { flatTime: '61' },
  ])('does not send anything with %o', (options) => {
    const { commands, errors } = get(options);
    expect(commands).toEqual([]);
    expect(Object.keys(errors)).toEqual(Object.keys(options));
  });
});
