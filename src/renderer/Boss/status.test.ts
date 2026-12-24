/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: status.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  exposureProgress,
  hartmannState,
  motorPosition,
  motorStatus,
  shutterState,
} from './status';

describe('BOSS status', () => {
  it('describes the shutter', () => {
    expect([1, 2, 3, 0, null].map((v) => shutterState(v).label)).toEqual([
      'Open',
      'Closed',
      'Error',
      '?',
      '?',
    ]);
  });

  it('describes the Hartmann doors', () => {
    expect([5, 6, 9, 10].map((v) => hartmannState(v).label)).toEqual([
      'Out',
      'Left In',
      'Right In',
      'Both In',
    ]);
    expect(hartmannState(13)).toEqual({
      label: 'Error | Out',
      severity: 'error',
    });
    expect(hartmannState(1).severity).toBe('warning');
    expect(hartmannState('x').label).toBe('?');
  });

  it('describes the motors', () => {
    expect(motorStatus(0).label).toBe('OK');
    expect(motorStatus(0b10001000).label).toBe('Moving');
    expect(motorStatus(2).severity).toBe('error');
    expect(motorStatus(null).severity).toBe('warning');
    expect([10, null].map(motorPosition)).toEqual(['10', '?']);
  });

  it('follows the exposure', () => {
    const integrating = ['INTEGRATING', 900, 100];
    expect(exposureProgress(integrating, 50)).toMatchObject({
      label: 'Integrating',
      remaining: 750,
      counting: true,
    });
    expect(exposureProgress(['PAUSED', 900, 100], 50)).toMatchObject({
      remaining: 800,
      counting: false,
    });
    expect(exposureProgress(integrating, 1000)).toMatchObject({
      percent: 100,
      remaining: 0,
      counting: false,
    });
    expect(exposureProgress(['IDLE', 0, 0], 0).timed).toBe(false);
    expect(exposureProgress(undefined, 0).label).toBe('?');
  });
});
