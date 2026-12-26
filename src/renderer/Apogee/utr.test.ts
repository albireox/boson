/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: utr.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  formatDuration,
  getExposureProgress,
  initialUtrState,
  utrReducer,
} from './utr';

describe('UTR reads', () => {
  const keyword = (name: string, ...values: unknown[]): Keyword => ({
    id: 1,
    date: 0,
    name: `apogee.${name}`,
    values,
    commander: null,
    code: 'i',
  });
  const read = (num: number) =>
    keyword('utrReadState', 'file', 'Reading', num, 10);

  it('ignores older reads until a new exposure', () => {
    let utr = [read(3), read(2)].reduce(utrReducer, initialUtrState);
    expect(utr.read?.readNum).toBe(3);

    utr = utrReducer(utr, keyword('exposureState', 'Stopping'));
    expect(utrReducer(utr, read(1)).read?.readNum).toBe(3);

    utr = utrReducer(utr, keyword('exposureState', 'Exposing'));
    expect(utrReducer(utr, read(1)).read?.readNum).toBe(1);
  });

  it('forgets an incomplete read', () => {
    const utr = [read(3), keyword('utrReadState', 'file')].reduce(
      utrReducer,
      initialUtrState
    );
    expect(utr.read).toBe(null);
  });

  it('computes the time left', () => {
    const utr = utrReducer(initialUtrState, read(3)).read!;
    expect(getExposureProgress(utr, 10, 5)).toEqual({
      percent: 25,
      remaining: 75,
    });
    expect(getExposureProgress({ ...utr, state: 'Done' }, 10, 0)).toEqual({
      percent: 30,
      remaining: 70,
    });
    expect(getExposureProgress(utr, 0, 0).remaining).toBe(0);
    expect(getExposureProgress(null, 10, 0)).toEqual({
      percent: 0,
      remaining: 0,
    });
    expect([59.2, 75, 600].map(formatDuration)).toEqual([
      '1:00',
      '1:15',
      '10:00',
    ]);
  });
});
