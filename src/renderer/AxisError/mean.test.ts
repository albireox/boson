/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: mean.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Iteration } from 'renderer/GuideMonitor/iterations';
import { getRunningMeans } from './mean';

const MINUTE = 60_000;

const iteration = (
  minutes: number,
  ra: number | undefined,
  field = 1
): Iteration => ({
  fit: {
    id: minutes,
    date: minutes * MINUTE,
    name: 'cherno.astrometry_fit',
    values: [],
    commander: null,
    code: 'i',
  },
  date: minutes * MINUTE,
  field,
  cameraRms: [],
  measured: { ra },
});

const getMeans = (iterations: Iteration[]) => {
  const means = getRunningMeans(iterations, ({ measured }) => measured.ra);
  return iterations.map((item) => means.get(item));
};

describe('getRunningMeans', () => {
  it('uses the last five values', () => {
    const values = [1, 2, 3, 4, 5, 11];
    expect(
      getMeans(values.map((value, index) => iteration(index, value)))
    ).toEqual([1, 1.5, 2, 2.5, 3, 5]);
  });

  it('ignores the exposures without a solution', () => {
    expect(
      getMeans([iteration(0, 1), iteration(1, undefined), iteration(2, 3)])
    ).toEqual([1, undefined, 2]);
  });

  it('starts again in each field, and if the guider was stopped', () => {
    expect(
      getMeans([
        iteration(0, 1),
        iteration(1, 5, 2),
        iteration(2, 7, 2),
        iteration(20, 9, 2),
      ])
    ).toEqual([1, 5, 6, 9]);
  });
});
