/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: values.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  getAxes,
  getCameraPositions,
  getExposureNumber,
  getImageLabel,
  getRotatorPosition,
  isSlewing,
  NO_EXPOSURE,
  updateExposure,
} from './values';

const keyword = (values: unknown[], date = 1000): Keyword => ({
  id: 1,
  date,
  name: 'x.y',
  values,
  commander: null,
  code: 'i',
});

describe('axes', () => {
  it('detects a slew', () => {
    expect(isSlewing(keyword(['Tracking', 'Tracking', 'Slewing']))).toBe(true);
    expect(isSlewing(keyword(['Tracking']))).toBe(false);
    expect(isSlewing(undefined)).toBe(false);
  });

  it('truncates the positions', () => {
    expect(getAxes(keyword([121.12345, null, 3]), undefined)).toMatchObject([
      { position: '121.12', state: 'Unknown' },
      { position: '?' },
      { position: '3' },
    ]);
  });

  it('does not invent a rotator position', () => {
    expect(getRotatorPosition(keyword([1, 2, null]))).toBeUndefined();
    expect(getRotatorPosition(keyword([1, 2, 0]))).toBe(0);
  });

  it('places the cameras opposite to each other', () => {
    const { angle, gfa2, gfa5 } = getCameraPositions(0);
    expect(angle).toBe(90);
    expect(gfa2.y).toBeCloseTo(0.75);
    expect(gfa5.y).toBeCloseTo(-0.75);
  });
});

describe('images', () => {
  it('labels them with the camera and the number', () => {
    expect(getImageLabel('/data/gcam/1/gimg-gfa2n-0042.fits')).toBe(
      'GFA2n: 0042'
    );
    expect(getImageLabel(null)).toBeUndefined();
  });

  it('gets the number of the exposure', () => {
    expect(getExposureNumber(keyword(['/d/gimg-gfa2n-0042.fits']))).toBe(42);
    expect(getExposureNumber(keyword(['/d/other-0042.fits']))).toBeUndefined();
  });
});

describe('exposure progress', () => {
  const state = (name: string, camera = 'gfa2') =>
    keyword([null, camera, name, null, 5, null, null, 2], 2000);

  it('follows the states of the cameras', () => {
    const idle = updateExposure(NO_EXPOSURE, state('idle'));
    const integrating = updateExposure(idle, state('integrating'));
    expect(integrating).toMatchObject({
      phase: 'integrating',
      seenIdle: true,
      duration: 10,
      start: 2000,
    });
    expect(updateExposure(integrating, state('reading')).phase).toBe('reading');
    expect(updateExposure(integrating, state('idle')).phase).toBe('idle');
  });

  it('ignores other cameras', () => {
    expect(updateExposure(NO_EXPOSURE, state('integrating', 'fvc'))).toBe(
      NO_EXPOSURE
    );
  });
});
