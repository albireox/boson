/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: progress.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { getProgress } from './progress';

function keyword(value: unknown, date: number, isCopy = false): Keyword {
  const values = [value];
  return { id: 1, date, name: '', values, commander: null, code: 'i', isCopy };
}

const moving = keyword('0x2', 1000);
const move = keyword(40.5, 1000);

describe('getProgress', () => {
  it('counts down from the duration of the trajectory', () => {
    const get = (now: number) =>
      getProgress({ status: moving, move }, now)?.left;
    // The clock may not have been updated yet.
    expect(get(0)).toBe(41);
    expect(get(1000)).toBe(41);
    expect(get(11_000)).toBe(31);
    expect(get(41_500)).toBe(0);
    // It takes a moment to know that it has ended.
    expect(get(43_000)).toBe(0);
  });

  it('calculates how much is done', () => {
    const get = (now: number) =>
      getProgress({ status: moving, move: keyword(40, 1000) }, now)?.percent;
    expect(get(0)).toBe(0);
    expect(get(11_000)).toBe(25);
    expect(get(43_000)).toBe(100);
  });

  it('is only known during a trajectory', () => {
    const get = (values: Parameters<typeof getProgress>[0], now = 2000) =>
      getProgress({ status: moving, move, ...values }, now);
    expect(get({ status: undefined })).toBeUndefined();
    expect(get({ status: keyword('0x1', 1000) })).toBeUndefined();
    expect(get({ move: undefined })).toBeUndefined();
    expect(get({ move: keyword(40, 1000, true) })).toBeUndefined();
    // Another movement, much later.
    expect(get({}, 100_000)).toBeUndefined();
  });

  it('ignores the trajectories that have ended', () => {
    const get = (file: Keyword) =>
      getProgress({ status: moving, move, file }, 6000)?.left;
    expect(get(keyword('/data/1.json', 5000))).toBeUndefined();
    // Those of the previous one.
    expect(get(keyword('/data/1.json', 500))).toBe(36);
    expect(get(keyword('/data/1.json', 5000, true))).toBe(36);
  });
});
