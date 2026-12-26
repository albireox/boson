/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: items.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { formatTime } from './format';
import {
  getPositionerName,
  type Item,
  parseItemKey,
  parsePositionerName,
  toItemKey,
} from './items';

describe('elements of the diagram', () => {
  it('converts the keys', () => {
    const items: Item[] = [
      { kind: 'positioner', id: 12 },
      { kind: 'gfa', id: 1 },
      { kind: 'fvc', id: 'fvc' },
      { kind: 'sextant', id: 6 },
      { kind: 'fiducial', id: 'F201752' },
    ];
    for (const item of items)
      expect(parseItemKey(toItemKey(item))).toEqual(item);
    expect(parseItemKey(undefined)).toBeNull();
    expect(parseItemKey('other:1')).toBeNull();
  });

  it('converts the names of the positioners', () => {
    expect(getPositionerName(12)).toBe('P0012');
    expect(['P0012', ' p12', '12', '0012'].map(parsePositionerName)).toEqual([
      12, 12, 12, 12,
    ]);
    expect(['', 'P', '12a', 'R1C1'].map(parsePositionerName)).toEqual(
      Array(4).fill(undefined)
    );
  });

  it('formats the times', () => {
    const date = Date.UTC(2026, 11, 24, 3, 4, 5);
    expect(formatTime(date, date + 1000)).toBe('03:04:05 UTC');
    expect(formatTime(date, date + 86400000)).toBe('2026-12-24 03:04:05 UTC');
    expect(formatTime(undefined)).toBeUndefined();
  });
});
