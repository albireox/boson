/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: iterations.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { describe, expect, test } from 'vite-plus/test';
import {
  getFieldMedians,
  getIterations,
  getMedian,
  getRange,
  getTimeLimits,
  hasGap,
} from './iterations';

type Name = 'fits' | 'guideRms' | 'fitRms' | 'corrections' | 'configurations';

/** Creates the history from the keywords in the order in which they were received. */
function create(...sent: [Name, unknown[]][]) {
  const history: Record<Name, Keyword[]> = {
    fits: [],
    guideRms: [],
    fitRms: [],
    corrections: [],
    configurations: [],
  };
  sent.forEach(([name, values], index) =>
    history[name].push({
      id: index + 1,
      date: (index + 1) * 1000,
      name,
      values,
      commander: null,
      code: 'i',
    })
  );
  return getIterations(history);
}

const fit = (
  exposure: number,
  offsets = [1, 2, 30, 0.9998]
): [Name, unknown[]] => [
  'fits',
  [exposure, 6, 10, 20, 1.2, -999, 0, ...offsets],
];
const rms = (exposure: number, value: number): [Name, unknown[]] => [
  'guideRms',
  [exposure, 0.1, 0.2, value],
];
const cameras: [Name, unknown[]] = [
  'fitRms',
  [0.2, 0.1, true, 0.2, true, 0.3, true, -999, false, 0.5, true, 0.6, true],
];

describe('iterations', () => {
  test('joins the keywords', () => {
    const [iteration, ...others] = create(rms(7, 0.3), cameras, fit(7), [
      'corrections',
      [-0.5, -1, 0, 0, 12],
    ]);
    expect(others).toEqual([]);
    expect(iteration).toMatchObject({
      date: 3000,
      exposure: 7,
      field: 0,
      guideRms: 0.3,
      fitRms: 0.2,
      cameraRms: [0.1, 0.2, 0.3, undefined, 0.5, 0.6],
      measured: { ra: 1, dec: 2, rot: 30 },
      applied: { ra: -0.5, dec: -1, rot: 0 },
      scale: 0.9998,
    });
  });

  test('a failed fit does not have values', () => {
    const [, failed] = create(
      rms(7, 0.3),
      cameras,
      fit(7),
      fit(8, [-999, -999, -999, -999]),
      ['corrections', [0, 0, 0, 0, 0]]
    );
    expect(failed.guideRms).toBeUndefined();
    expect(failed.fitRms).toBeUndefined();
    expect(failed.cameraRms.every((value) => value === undefined)).toBe(true);
    expect(failed.measured).toEqual({});
    expect(failed.scale).toBeUndefined();
    expect(failed.applied).toEqual({ ra: 0, dec: 0, rot: 0 });
  });

  test('does not mix exposures', () => {
    // The first one was not corrected, and the fit of the 8 was not received.
    const iterations = create(
      ['corrections', [9, 9, 9, 9, 9]],
      fit(7),
      rms(8, 0.4),
      cameras,
      ['corrections', [1, 1, 1, 1, 1]],
      fit(9)
    );
    expect(iterations).toHaveLength(2);
    for (const { applied, guideRms, fitRms } of iterations) {
      expect([applied, guideRms, fitRms]).toEqual([
        undefined,
        undefined,
        undefined,
      ]);
    }
  });

  test('calculates the median of each field', () => {
    const iterations = create(
      rms(1, 0.9),
      fit(1),
      ['configurations', [100, 5]],
      rms(2, 0.2),
      fit(2),
      // Repeated, for example in the status, or without a configuration.
      ['configurations', [100, 5]],
      ['configurations', [-999]],
      rms(3, 0.4),
      fit(3),
      ['configurations', [101, 5]],
      fit(4)
    );
    expect(iterations.map(({ field }) => field)).toEqual([0, 1, 1, 2]);
    const medians = getFieldMedians(iterations);
    // There is no RMS in the last one.
    expect(medians.map(({ field }) => field)).toEqual([0, 1]);
    expect(medians[1].median).toBeCloseTo(0.3);
    expect([medians[1].start, medians[1].end]).toEqual([5000, 9000]);
  });
});

test('median', () => {
  expect(getMedian([])).toBeUndefined();
  expect(getMedian([undefined, 3])).toBe(3);
  expect(getMedian([10, 1, undefined, 2])).toBe(2);
  expect(getMedian([4, 1, 2, 3])).toBe(2.5);
});

describe('range', () => {
  const usual = Array.from({ length: 100 }, (_, index) => (index % 11) / 10);

  test('is not smaller than the minimum', () => {
    expect(getRange([], { minimum: 1 })).toEqual([-1.1, 1.1]);
    expect(getRange([0.1], { minimum: 1, isPositive: true })).toEqual([0, 1.1]);
  });

  test('includes all the values if they are similar', () => {
    const [min, max] = getRange([...usual, -1.5], { minimum: 0.1 });
    expect(max).toBeGreaterThan(1.5);
    expect(min).toBe(-max);
  });

  test('does not include those that are too large', () => {
    const [min, max] = getRange([...usual, 30_000, -50], { minimum: 0.1 });
    expect(max).toBeGreaterThan(1);
    expect(max).toBeLessThan(2);
    expect(min).toBe(-max);
  });

  test('can be around the median', () => {
    const values = [0.998, 0.9997, 0.9998, 0.9999, undefined];
    const [min, max] = getRange(values, { minimum: 0.0002, centre: null });
    expect((min + max) / 2).toBeCloseTo(0.99975, 6);
  });
});

describe('times', () => {
  const HOUR = 3600 * 1000;
  const iterations = create(fit(1), fit(2), fit(3));

  test('limits', () => {
    const now = 5 * HOUR;
    expect(getTimeLimits(iterations, '3', now)).toEqual([2 * HOUR, now]);
    expect(getTimeLimits(iterations, 'all', now)).toEqual([1000, now]);
    // Only the last night.
    expect(getTimeLimits(iterations, 'all', 48 * HOUR)).toEqual([
      48 * HOUR - HOUR / 6,
      48 * HOUR,
    ]);
    expect(getTimeLimits([], 'all', now)).toEqual([now - HOUR / 6, now]);
    // The last one arrived after updating the time.
    expect(getTimeLimits(iterations, '1', 2000)[1]).toBe(3000);
  });

  test('gaps', () => {
    const [first, second] = iterations;
    expect(hasGap(first, second)).toBe(false);
    expect(hasGap(first, { ...second, field: 1 })).toBe(true);
    expect(hasGap(first, { ...second, date: HOUR })).toBe(true);
  });
});
