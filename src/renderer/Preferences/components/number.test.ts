/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: number.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { parseNumber } from './number';

describe('the numbers in the preferences', () => {
  it('accepts numbers', () => {
    expect(parseNumber(' 12.5 ')).toBe(12.5);
    expect(parseNumber('.5')).toBe(0.5);
    expect(parseNumber('46', { isInteger: true })).toBe(46);
  });

  it('rejects anything else', () => {
    for (const text of ['', ' ', '-1', '1e3', '0x10', '1,5', 'a']) {
      expect(parseNumber(text), text).toBeNull();
    }
    expect(parseNumber('1.5', { isInteger: true })).toBeNull();
  });

  it('applies the limits', () => {
    const limits = { min: 0.1, max: 2 };
    expect(parseNumber('0', limits)).toBeNull();
    expect(parseNumber('0.1', limits)).toBe(0.1);
    expect(parseNumber('2', limits)).toBe(2);
    expect(parseNumber('2.1', limits)).toBeNull();
  });
});
