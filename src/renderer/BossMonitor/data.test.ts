/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: data.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { addSamples, getRange, getTimes, resample } from './data';

const TIME_RANGE = 1800 * 1000;
const end = 10 * TIME_RANGE;
const start = end - TIME_RANGE;
const minute = 60000;
const sample = (id: number, minutes: number, value: number | null) => ({
  id,
  time: start + minutes * minute,
  value,
});

describe('samples', () => {
  it('ignores duplicates and keeps the last old one', () => {
    const first = addSamples([], [sample(2, -1, 2), sample(1, -5, 1)], start);
    expect(first.map((s) => s.id)).toEqual([2]);
    const second = addSamples(first, [sample(2, -1, 2)], start);
    expect(second).toBe(first);
    expect(addSamples(first, [sample(3, 1, 3)], start)).toHaveLength(2);
  });
});

describe('resample', () => {
  it('holds the values', () => {
    expect(
      resample([sample(1, -1, 5), sample(2, 20, 7)], end, TIME_RANGE, 3)
    ).toEqual([5, 5, 7, 7, 7, 7, 7]);
    expect(resample([sample(1, 15, 5)], end, TIME_RANGE, 3)).toEqual([
      null,
      null,
      5,
      5,
      5,
      5,
      5,
    ]);
  });

  it('keeps the extremes of each interval in order', () => {
    const up = [sample(1, 1, 1), sample(2, 2, 9), sample(3, 3, 4)];
    expect(resample(up, end, TIME_RANGE, 1)).toEqual([1, 9, 4]);
    const down = [sample(1, 1, 9), sample(2, 2, 1)];
    expect(resample(down, end, TIME_RANGE, 1)).toEqual([9, 1, 1]);
  });

  it('has nothing before it was cleared', () => {
    expect(resample([sample(1, -1, 5)], end, TIME_RANGE, 3, end - 1)).toEqual([
      null,
      null,
      null,
      null,
      5,
      5,
      5,
    ]);
  });

  it('plots the same number of times', () => {
    expect(getTimes(end, TIME_RANGE, 3)).toHaveLength(7);
    expect(getTimes(end, TIME_RANGE, 3).at(-1)).toBe(end);
  });

  it('grows the range to show all the values', () => {
    expect(getRange([0, 12], [null, 0, 11], 2)).toEqual([0, 12]);
    expect(getRange([0, 12], [12, -1], 2)).toEqual([-2, 14]);
    expect(getRange([-140, -90], [-125, 20.5], 10)).toEqual([-140, 30]);
  });
});
