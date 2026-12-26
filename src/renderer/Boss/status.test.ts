/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: status.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  getExposureProgress,
  getHartmannState,
  getMotorPosition,
  getMotorStatus,
  getShutterState,
} from './status';

describe('BOSS status', () => {
  it('describes the shutter', () => {
    expect([1, 2, 3, 0, null].map((v) => getShutterState(v).label)).toEqual([
      'Open',
      'Closed',
      'Error',
      'Unknown',
      'Unknown',
    ]);
  });

  it('describes the Hartmann doors', () => {
    expect([5, 6, 9, 10].map((v) => getHartmannState(v).label)).toEqual([
      'Out',
      'Left In',
      'Right In',
      'Both In',
    ]);
    expect(getHartmannState(13)).toEqual({
      label: 'Error | Out',
      severity: 'error',
    });
    expect(getHartmannState(1).severity).toBe('warning');
    expect(getHartmannState('x').label).toBe('Unknown');
  });

  it('describes the motors', () => {
    expect(getMotorStatus(0).label).toBe('OK');
    expect(getMotorStatus(0b10001000).label).toBe('Moving');
    expect(getMotorStatus(2).severity).toBe('error');
    expect(getMotorStatus(null).severity).toBe('warning');
    expect([10, null].map(getMotorPosition)).toEqual(['10', '?']);
  });

  it('follows the exposure', () => {
    const integrating = ['INTEGRATING', 900, 100];
    expect(getExposureProgress(integrating, 50)).toMatchObject({
      label: 'Integrating',
      remaining: 750,
      counting: true,
    });
    expect(getExposureProgress(['PAUSED', 900, 100], 50)).toMatchObject({
      remaining: 800,
      counting: false,
    });
    expect(getExposureProgress(integrating, 1000)).toMatchObject({
      percent: 100,
      remaining: 0,
      counting: false,
    });
    expect(getExposureProgress(['IDLE', 0, 0], 0).timed).toBe(false);
    expect(getExposureProgress(undefined, 0).label).toBe('Unknown');
  });
});
