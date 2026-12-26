/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: angles.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  parseArcseconds,
  parseNumber,
  parseSexagesimal,
  splitPair,
} from './angles';

describe('parseNumber', () => {
  it('only accepts decimal numbers', () => {
    expect(parseNumber(' -1.5 ')).toBe(-1.5);
    expect(parseNumber('+.5')).toBe(0.5);
    for (const text of ['', '1e3', '0x10', '1,5', 'a', '1 2', '-', '.']) {
      expect(parseNumber(text)).toBeUndefined();
    }
  });
});

describe('parseSexagesimal', () => {
  it.each([
    ['10:30:00', 10.5],
    ['10 30 36', 10.51],
    ['10h30m36s', 10.51],
    [`-0°30'00"`, -0.5],
    ['−00:30', -0.5],
    ['+41.27', 41.27],
    ['7', 7],
  ])('reads %s', (text, expected) => {
    expect(parseSexagesimal(text)).toBeCloseTo(expected, 9);
  });

  it.each([
    '',
    'a',
    '10:60:00',
    '10:30:60',
    '1:2:3:4',
    '10.5:30',
    '1:-2',
    '--1',
  ])('rejects %s', (text) => {
    expect(parseSexagesimal(text)).toBeUndefined();
  });
});

describe('parseArcseconds', () => {
  it('has the seconds at the end', () => {
    expect(parseArcseconds('90')).toBe(90);
    expect(parseArcseconds('-1:30.5')).toBe(-90.5);
    expect(parseArcseconds('0:01:30')).toBe(90);
    expect(parseArcseconds('1:75')).toBeUndefined();
    expect(parseArcseconds('')).toBeUndefined();
  });
});

describe('splitPair', () => {
  it.each([
    ['10:30:00 +41:16:09', ['10:30:00', '+41:16:09']],
    ['10 30 00 -41 16 09', ['10 30 00', '-41 16 09']],
    ['10 30 00.1 41 16 09.2', ['10 30 00.1', '41 16 09.2']],
    ['157.5, 41.27', ['157.5', '41.27']],
    ['157.5 41.27', ['157.5', '41.27']],
    ['157.5\t-41.27\n', ['157.5', '-41.27']],
  ])('separates %s', (text, expected) => {
    expect(splitPair(text)).toEqual(expected);
  });

  it('ignores a single coordinate', () => {
    for (const text of [
      '10:30:00',
      '10 30 00',
      '157.5',
      '',
      'M 31',
      '1, 2, 3',
    ]) {
      expect(splitPair(text)).toBeNull();
    }
  });
});
