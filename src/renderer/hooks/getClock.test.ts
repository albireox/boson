/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-27
 *  @Filename: getClock.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import getClock from './getClock';

describe('getClock', () => {
  it('uses the offset at both observatories', () => {
    for (const observatory of ['APO', 'LCO']) {
      expect(getClock(100_000, -37, observatory)).toEqual({
        now: 63,
        warning: undefined,
      });
      expect(getClock(100_000, 0, observatory).now).toBe(100);
    }
  });

  it('depends on the observatory if it could not be checked', () => {
    expect(getClock(100_000, null, 'APO')).toEqual({
      now: 63,
      warning: 'Clock not checked, assumed to be TAI',
    });
    expect(getClock(100_000, null, 'LCO')).toEqual({
      now: 100,
      warning: 'Clock not checked, assumed to be UTC',
    });
    expect(getClock(100_000, undefined, 'LCO').warning).toBe(
      'Checking the clock'
    );
  });
});
