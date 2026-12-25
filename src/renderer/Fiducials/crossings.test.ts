/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: crossings.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { describe, expect, it } from 'vite-plus/test';
import {
  AXES,
  formatArcsec,
  formatTicks,
  getCrossings,
  getErrorRange,
  getPositionRange,
  getTimeRange,
} from './crossings';

function keyword(id: number, values: Keyword['values']): Keyword {
  return {
    id,
    date: id * 1000,
    name: 'mcp.test',
    values,
    commander: null,
    code: 'i',
  };
}

const OPTIONS = { limit: 600, connectedAt: 0 };

function getResults(
  crossed: Keyword[],
  msOn: Keyword[],
  options: Parameters<typeof getCrossings>[4] = OPTIONS
) {
  return getCrossings('az', crossed, [], msOn, options).map(
    ({ result }) => result
  );
}

describe('getCrossings', () => {
  it('reads the values', () => {
    const crossings = getCrossings(
      'rot',
      [keyword(1, [42, 3.52, 99999, -12]), keyword(4, [43, 6.51, 5, 30])],
      [keyword(3, [-1, 5.1])],
      [],
      OPTIONS
    );
    expect(crossings).toEqual([
      {
        id: 1,
        axis: 'rot',
        date: 1000,
        index: 42,
        position: 3.52,
        error: -12,
        change: undefined,
        result: 'unknown',
      },
      {
        id: 3,
        axis: 'rot',
        date: 3000,
        index: -1,
        position: 5.1,
        result: 'bad',
      },
      {
        id: 4,
        axis: 'rot',
        date: 4000,
        index: 43,
        position: 6.51,
        error: 30,
        change: 5,
        result: 'unknown',
      },
    ]);
  });

  it('ignores a position in ticks and incomplete values', () => {
    const bad = [keyword(1, [-1, 19853641]), keyword(2, [])];
    const crossings = getCrossings('az', [], bad, [], OPTIONS);
    expect(crossings).toHaveLength(1);
    expect(crossings[0].position).toBeUndefined();
    expect(getResults([keyword(1, [3])], [])).toEqual(['unknown']);
  });

  it('knows if the errors were corrected', () => {
    const crossed = [2, 4, 6, 8].map((id) => keyword(id, [id, 10, 0, 50]));
    const msOn = [
      keyword(1, [true]),
      keyword(3, [false]),
      // It also corrects the last one, but not those before.
      keyword(7, ['T']),
    ];
    expect(getResults(crossed, msOn)).toEqual([
      'corrected',
      'notCorrected',
      'corrected',
      'corrected',
    ]);
  });

  it('knows if they are too large', () => {
    const crossed = [
      keyword(2, [1, 10, 0, -600]),
      keyword(3, [1, 10, 0, 599]),
      keyword(5, [1, 10, 0, 700]),
    ];
    const msOn = [keyword(1, [true]), keyword(4, [false]), keyword(6, [true])];
    expect(getResults(crossed, msOn)).toEqual([
      'tooLarge',
      'corrected',
      'tooLarge',
    ]);
    expect(
      getResults(crossed, msOn, { limit: undefined, connectedAt: 0 })
    ).toEqual(['unknown', 'unknown', 'corrected']);
  });

  it('does not know it if the connection was lost', () => {
    const crossed = [keyword(2, [1, 10, 0, 5]), keyword(4, [1, 10, 0, 5])];
    const msOn = [keyword(1, [true])];
    expect(
      getResults(crossed, msOn, { limit: 600, connectedAt: 3000 })
    ).toEqual(['corrected', 'unknown']);
  });
});

describe('ranges', () => {
  const crossings = getCrossings(
    'az',
    [keyword(1, [1, 10, 0, -5]), keyword(2, [2, 30, 0, 200])],
    [],
    [],
    OPTIONS
  );

  it('centres the errors', () => {
    expect(getErrorRange([])[1]).toBeCloseTo(57.5);
    expect(getErrorRange(crossings)[0]).toBeCloseTo(-230);
    expect(getErrorRange(crossings)[1]).toBeCloseTo(230);
  });

  it('includes the crossings of the last hours', () => {
    const hour = 3600_000;
    expect(getTimeRange([], hour)).toEqual([hour - hour / 6, hour]);
    expect(getTimeRange(crossings, hour)).toEqual([1000, hour]);
    expect(getTimeRange(crossings, 20 * hour)).toEqual([8 * hour, 20 * hour]);
  });

  it('includes the positions', () => {
    expect(getPositionRange([undefined])).toEqual([0, 90]);
    expect(getPositionRange([30])).toEqual([25, 35]);
    expect(getPositionRange([10, undefined, 110])).toEqual([6, 114]);
  });
});

it('formats the errors', () => {
  expect(formatTicks(5)).toBe('+5');
  expect(formatTicks(-5)).toBe('-5');
  expect(formatTicks(undefined)).toBe('-');
  expect(formatArcsec(100, AXES[0])).toBe('+1.40″');
  expect(formatArcsec(-100, AXES[2])).toBe('-2.13″');
});
