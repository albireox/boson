/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: exposure.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  estimateExposure,
  getExposureState,
  getProgress,
  getTimeLeft,
} from './exposure';

const OPTIONS = {
  stages: [],
  bossTime: '900',
  apogeeReads: '46',
  count: '2',
  pairs: true,
};

const keyword = (values: unknown[]): Keyword => ({
  id: 1,
  date: 0,
  name: 'hal.exposure_state_boss',
  values,
  commander: null,
  code: 'i',
});

describe('estimateExposure', () => {
  it('depends on the observatory', () => {
    expect(estimateExposure(OPTIONS, 'APO')).toEqual({
      boss: 'BOSS: ~1960 s (2x900)',
      apogee: 'APOGEE: ~1893 s (2xAB)',
    });
    expect(estimateExposure(OPTIONS, 'LCO')).toEqual({
      boss: 'BOSS: ~1880 s (2x900)',
      apogee: 'APOGEE: ~1845 s (2xAB)',
    });
  });

  it('handles single cameras and auto mode', () => {
    expect(
      estimateExposure({ ...OPTIONS, stages: ['expose_boss'] }, 'APO')
    ).toEqual({ boss: 'BOSS: ~1960 s (2x900)' });
    expect(
      estimateExposure(
        { ...OPTIONS, stages: ['expose_apogee'], pairs: false },
        'APO'
      )
    ).toEqual({ apogee: 'APOGEE: ~975 s (2 A)' });
    expect(estimateExposure({ ...OPTIONS, stages: ['auto'] }, 'APO').boss).toBe(
      'BOSS: ??? s (auto)'
    );
    expect(estimateExposure({ ...OPTIONS, bossTime: 'x' }, 'APO').boss).toBe(
      'BOSS: ~? s (2x?)'
    );
  });
});

describe('progress', () => {
  it('reads the states of both cameras', () => {
    expect(getExposureState(keyword([1, 2, 30, 900]), 'boss')).toEqual({
      current: 1,
      count: 2,
      remaining: 30,
      total: 900,
    });
    expect(
      getExposureState(keyword([1, 2, 'AB', 47, -3, 500]), 'apogee')
    ).toEqual({ current: 1, count: 2, remaining: 0, total: 500 });
    expect(getExposureState(keyword([]), 'boss')?.total).toBe(0);
    expect(getExposureState(undefined, 'boss')).toBeUndefined();
  });

  it('counts down', () => {
    expect(getTimeLeft(30, 10_500)).toBe(20);
    expect(getTimeLeft(30, -100)).toBe(30);
    expect(getTimeLeft(30, 60_000)).toBe(0);
  });

  it('computes the percentage completed', () => {
    expect(getProgress(25, 100)).toBe(75);
    expect(getProgress(200, 100)).toBe(0);
    expect(getProgress(0, 0)).toBe(0);
  });
});
