/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: files.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { getLoadedId, getPaths, getSjd } from './files';

const DIRECTORY = '/data/logs/jaeger/configurations';

function keyword(id: number, values: unknown[]): Keyword {
  return { id, date: 1, name: 'x.y', values, commander: null, code: ':' };
}

describe('files of the configurations', () => {
  it('calculates the night', () => {
    // MJD 60429 starts at 2024-04-29 00:00 UTC.
    const get = (observatory: string, hour: number, minute = 0) =>
      getSjd(observatory, Date.UTC(2024, 3, 29, hour, minute));
    expect(get('APO', 0)).toBe(60429);
    expect(get('APO', 16, 47)).toBe(60429);
    expect(get('APO', 16, 49)).toBe(60430);
    expect(get('LCO', 14, 23)).toBe(60429);
    expect(get('LCO', 14, 25)).toBe(60430);
  });

  it('knows which configuration is loaded', () => {
    const file = (id: number) =>
      keyword(id, [`${DIRECTORY}/60429/configuration-12.json`]);
    expect(getLoadedId(undefined, undefined)).toBeUndefined();
    expect(getLoadedId(keyword(1, [10, 5]), undefined)).toBe(10);
    expect(getLoadedId(keyword(1, [-999, -999]), undefined)).toBeNull();
    // With RabbitMQ only the file may be known.
    expect(getLoadedId(undefined, file(1))).toBe(12);
    expect(getLoadedId(keyword(1, [10]), file(2))).toBe(12);
    // The file is the one of the previous configuration.
    expect(getLoadedId(keyword(2, [13]), file(1))).toBe(13);
    expect(getLoadedId(keyword(1, [13]), keyword(2, ['/a/b.txt']))).toBe(13);
  });

  it('finds the files', () => {
    const now = Date.UTC(2024, 3, 29);
    const today = `${DIRECTORY}/60429/configuration-12.json`;
    const previous = `${DIRECTORY}/60428/configuration-12.json`;
    expect(getPaths(12, undefined, 'APO', now)).toEqual([today]);
    expect(getPaths(12, today, 'APO', now)).toEqual([today]);
    expect(getPaths(12, previous, 'APO', now)).toEqual([previous, today]);
    // It is of other configuration.
    expect(
      getPaths(12, `${DIRECTORY}/60429/configuration-11.json`, 'APO', now)
    ).toEqual([today]);
  });
});
