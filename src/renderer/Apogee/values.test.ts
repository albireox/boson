/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: values.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { parseLimits, toBoolean, toNumber } from './values';

describe('values', () => {
  it('reads booleans and numbers', () => {
    expect([true, 1, 'Open'].map(toBoolean)).toEqual([true, true, true]);
    expect([false, 0, 'off', null, '?'].map(toBoolean)).toEqual([
      false,
      false,
      false,
      null,
      null,
    ]);
    expect([null, '', 'x', '2.5'].map(toNumber)).toEqual([
      null,
      null,
      null,
      2.5,
    ]);
  });

  it('parses limit switches', () => {
    expect(parseLimits([false, false]).severity).toBe('normal');
    expect(parseLimits([true, false]).severity).toBe('warning');
    expect(parseLimits([false, null]).limits).toEqual(['0', '?']);
    expect(parseLimits([false, false, true, true]).severity).toBe('error');
  });
});
