/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: logic.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  getAddress,
  getDescription,
  getInputs,
  getPath,
  NAMES,
  searchSignals,
} from './logic';

describe('getPath', () => {
  it('finds the results that use a bit', () => {
    expect(getPath('n_rail_stop')).toEqual(['azimuth', 'stop_buttons_out']);
    expect(getPath('rot_slip')).toEqual(['rotator', 'rot_mtr_perm']);
  });

  it('ends in the name if it is a result', () => {
    expect(getPath('altitude')).toEqual(['altitude']);
    expect(getPath('flat_field_scr_clsd')?.at(-1)).toBe('flat_field_scr_clsd');
  });

  it('does not find what is not used', () => {
    expect(getPath('ff_1_stat')).toBeUndefined();
    expect(getPath('abc')).toBeUndefined();
  });
});

describe('logic', () => {
  it('describes bits and results', () => {
    expect(getDescription('n_rail_stop')).toBe('North railing e-stop');
    expect(getDescription('azimuth')).toBe('The azimuth axis can move');
    expect(getDescription('abc')).toBe('');
  });

  it('lists the inputs only once', () => {
    expect(getInputs(['and', 'a', ['or', 'b', ['not', 'a']]])).toEqual([
      'a',
      'b',
    ]);
  });
});

describe('searchSignals', () => {
  it('finds all the words in the name or the description', () => {
    expect(searchSignals('NORTH railing')).toEqual(['n_rail_stop']);
    expect(searchSignals('rot_slip')).toEqual(['rot_slip']);
    expect(searchSignals('abc def')).toEqual([]);
  });

  it('returns all of them, in order, without a text', () => {
    expect(searchSignals(' ')).toEqual(NAMES);
    expect(NAMES).toEqual([...NAMES].sort());
  });
});

describe('getAddress', () => {
  it('is only for the signals of the PLC', () => {
    expect(getAddress('ff_1_stat')).toBe('ab_I1_L13, 0');
    expect(getAddress('azimuth')).toBeUndefined();
  });
});
