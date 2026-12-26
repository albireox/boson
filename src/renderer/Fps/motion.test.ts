/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: motion.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { getExpectedAngles, getMotion, parsePaths } from './motion';

const PATH = {
  alpha: [
    [10, 1],
    [20, 2],
    [50, 5],
  ],
  beta: [[170, 1]],
};

function keyword(value: unknown, date: number, isCopy = false): Keyword {
  const values = [value];
  return { id: 1, date, name: '', values, commander: null, code: 'i', isCopy };
}

describe('parsePaths', () => {
  it('reads the paths of the robots that move', () => {
    const trajectory = {
      1: PATH,
      2: { alpha: [], beta: [[1, 1]] },
      3: { alpha: [[1, 1]] },
      4: { alpha: [[null, 1]], beta: [[1, 1]] },
      5: null,
    };
    const paths = parsePaths(JSON.stringify({ trajectory }))!;
    expect(Object.fromEntries(paths)).toEqual({ 1: PATH });
    expect(parsePaths('{}')).toBeNull();
    // As Python writes it.
    expect(parsePaths('{"trajectory": {}, "x": NaN}')!.size).toBe(0);
  });
});

describe('getExpectedAngles', () => {
  const paths = parsePaths(JSON.stringify({ trajectory: { 1: PATH } }))!;

  it('interpolates the paths', () => {
    const get = (now: number) =>
      getExpectedAngles({ paths, start: 1000 }, 1, now);
    // The clock may not have been updated yet.
    expect(get(0)).toEqual({ alpha: 10, beta: 170 });
    expect(get(2000)).toEqual({ alpha: 10, beta: 170 });
    expect(get(2500)).toEqual({ alpha: 15, beta: 170 });
    expect(get(3000)?.alpha).toBe(20);
    expect(get(4500)?.alpha).toBe(35);
    expect(get(60_000)?.alpha).toBe(50);
  });

  it('stops at the end of the movement', () => {
    const animation = { paths, start: 1000, end: 2500 };
    expect(getExpectedAngles(animation, 1, 9000)?.alpha).toBe(15);
  });

  it('is not known for the other robots', () => {
    expect(getExpectedAngles({ paths, start: 0 }, 2, 0)).toBeUndefined();
    expect(getExpectedAngles(null, 1, 0)).toBeUndefined();
  });
});

describe('getMotion', () => {
  const KEYWORDS = {
    status: keyword('0x2', 2000),
    file: keyword('/data/2.json', 990),
    move: keyword(40, 1000),
    // Of the previous trajectory.
    dump: keyword('/data/1.json', 500),
  };
  const get = (values: Partial<typeof KEYWORDS> = {}) =>
    getMotion({ ...KEYWORDS, ...values });

  it('starts when jaeger sends the duration', () => {
    expect(get()).toEqual({ start: 1000 });
    expect(get({ dump: undefined })).toEqual({ start: 1000 });
    // It is not moving yet.
    expect(get({ status: keyword('0x1', 900) })).toBeUndefined();
    expect(get({ move: keyword(40, 100) })).toBeUndefined();
  });

  it('ends when the robots stop or the trajectory fails', () => {
    const status = keyword('0x1', 9000);
    expect(get({ status })).toEqual({ start: 1000, end: 9000 });
    const dump = keyword('/data/2.json', 8000);
    expect(get({ dump })).toEqual({ start: 1000, end: 8000 });
    expect(get({ status, dump })).toEqual({ start: 1000, end: 8000 });
  });

  it('is only known for the trajectory in the file', () => {
    // The file of this trajectory was not created.
    expect(get({ move: keyword(40, 60_000) })).toBeUndefined();
    expect(get({ file: undefined })).toBeUndefined();
    expect(get({ file: keyword('/data/2.json', 990, true) })).toBeUndefined();
    expect(get({ move: keyword(40, 1000, true) })).toBeUndefined();
    // boson is not connected.
    expect(get({ status: undefined })).toBeUndefined();
  });
});
