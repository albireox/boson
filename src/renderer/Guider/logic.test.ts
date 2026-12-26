/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: logic.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { isGuiding, isIdle } from 'renderer/guiderStatus';
import {
  areCamerasBusy,
  describeFit,
  describeStatus,
  type Exposure,
  getCameraRows,
  getExposureNumber,
  getFieldOffset,
  getGuideRows,
  parseNumber,
  updateExposure,
} from './logic';

function keyword(values: unknown[], id = 1): Keyword {
  return { id, date: id * 1000, name: '', values, commander: null, code: 'i' };
}

describe('status', () => {
  it.each([
    [1, 'Idle', false],
    ['0x01', 'Idle', false],
    ['0x02', 'Exposing', true],
    [0x12, 'Stopping', true],
    [0x22, 'Error', true],
    [0x40, 'Waiting', true],
    ['nothing', 'Unknown', false],
  ])('%s is %s', (bits, text, guiding) => {
    expect(describeStatus(keyword([bits])).text).toBe(text);
    expect(isGuiding(keyword([bits]))).toBe(guiding);
  });

  it('can be stopped unless it is idle', () => {
    expect(isIdle(keyword(['0x1']))).toBe(true);
    // It is also idle after a failure.
    expect(isIdle(keyword(['0x21']))).toBe(true);
    expect(isIdle(keyword(['0x2']))).toBe(false);
  });

  it('is unknown until it is received', () => {
    expect(describeStatus(undefined).text).toBe('Unknown');
    expect(isGuiding(undefined)).toBe(false);
    expect(isIdle(undefined)).toBe(false);
  });
});

const LIMITS = {
  rms: { warning: 0.5, error: 1 },
  fwhm: { warning: 1.5, error: 2.5 },
};

it('describes the last fit', () => {
  const rms = keyword([1, 2, 3, 0.734]);
  const fit = keyword([1, 2, 3, 4, 1.234, 5]);
  expect(describeFit(keyword([true]), rms, fit, LIMITS)).toEqual({
    solved: true,
    rms: { text: 'RMS 0.73″', color: 'warning' },
    fwhm: { text: 'FWHM 1.23″', color: 'success' },
  });
  expect(
    describeFit(keyword([false]), rms, keyword([1, 2, 3, 4, -999]), LIMITS)
  ).toEqual({
    solved: false,
    rms: { text: 'RMS 0.73″', color: undefined },
    fwhm: { text: 'FWHM ?' },
  });
  expect(describeFit(undefined, undefined, undefined, LIMITS)).toEqual({
    solved: false,
    rms: null,
    fwhm: null,
  });
});

it.each([
  [0.499, 'success'],
  [0.5, 'warning'],
  [1, 'warning'],
  [1.01, 'error'],
])('an RMS of %s is %s', (value, color) => {
  const { rms } = describeFit(
    keyword([true]),
    keyword([1, 2, 3, value]),
    undefined,
    LIMITS
  );
  expect(rms?.color).toBe(color);
});

it('reads the number of the exposure', () => {
  const path = (name: string) => keyword([`/data/gcam/60000/${name}`]);
  expect(getExposureNumber(path('gimg-gfa1n-0012.fits'))).toBe(12);
  expect(getExposureNumber(path('fvc-fvc1n-0012.fits'))).toBe(null);
  expect(getExposureNumber(undefined)).toBe(null);
});

it('follows the exposures', () => {
  const state = (camera: string, phase: string, id = 1) =>
    keyword([camera, camera, phase, 'object', 15, 0, 1, 2], id);
  const idle: Exposure = { phase: 'idle' };

  expect(updateExposure(idle, state('fvc1n', 'integrating'))).toBe(idle);
  const integrating = updateExposure(idle, state('gfa1n', 'integrating', 5));
  expect(integrating).toEqual({
    phase: 'integrating',
    start: 5000,
    duration: 30,
  });
  // The other cameras do not restart it.
  expect(updateExposure(integrating, state('gfa2n', 'integrating', 6))).toBe(
    integrating
  );
  expect(updateExposure(integrating, state('gfa1n', 'reading')).phase).toBe(
    'reading'
  );
  expect(updateExposure(integrating, state('gfa1n', 'idle')).phase).toBe(
    'idle'
  );

  expect(areCamerasBusy(state('gfa1n', 'reading'))).toBe(true);
  expect(areCamerasBusy(state('gfa1n', 'idle'))).toBe(false);
  expect(areCamerasBusy(state('fvc1n', 'reading'))).toBe(false);
});

it('only shows the corrections of the last fit', () => {
  const fit = keyword([1, 2, 3, 4, 1.2, 0.5, -0.4, -999, 1.0001], 10);
  const rows = (correctionId: number) =>
    getGuideRows({
      'cherno.astrometry_fit': fit,
      'cherno.correction_applied': keyword([1, 2, 3, 4, 5], correctionId),
      'cherno.focus_fit': keyword([0, 0, 0, 0, 0, 0, 33]),
      'cherno.pid_ra': keyword([0.2, 0, 0]),
    });

  expect(rows(11).map((row) => row.measured)).toEqual([
    '0.500',
    '-0.400',
    '-',
    '33.0',
    '1.000100',
  ]);
  expect(rows(11).map((row) => row.applied)).toEqual([
    '1.000',
    '2.000',
    '3.0',
    '5.0',
    '',
  ]);
  expect(rows(9).map((row) => row.applied)).toEqual(['-', '-', '-', '-', '']);
  expect(rows(9)[0].pid).toEqual(['0.2', '0', '0']);
});

it('does not hide offsets larger than the value for not measured', () => {
  const rows = getGuideRows({
    'cherno.astrometry_fit': keyword([1, 2, 3, 4, 1.2, 0, 0, -1023.4, 1], 1),
  });
  expect(rows[2].measured).toBe('-1023.4');
});

describe('cameras', () => {
  const solution = (
    camera: string,
    exposure: number,
    solved: boolean,
    id = 1
  ) =>
    keyword(
      [camera, exposure, solved, 0, 0, 0, 0, 0, solved ? 'gaia' : ''],
      id
    );
  const fwhm = (camera: string, exposure: number, id = 1) =>
    keyword([camera, exposure, 1.234, 20, 12], id);
  const rms = [0.05, 0.04, true, -999, false, 0.2, false];

  it('shows the results of each one', () => {
    const rows = getCameraRows(
      [solution('gfa1', 7, true, 10), solution('gfa2', 7, false, 11)],
      [fwhm('gfa1', 7, 8)],
      keyword(rms, 12)
    );
    expect(rows).toHaveLength(6);
    expect(rows[0]).toEqual({
      camera: 'gfa1',
      solved: true,
      method: 'gaia',
      fwhm: '1.23',
      sources: '12',
      rms: '0.040',
      isFitted: true,
    });
    expect(rows[1]).toMatchObject({ solved: false, fwhm: '-', rms: '-' });
    expect(rows[2]).toMatchObject({ rms: '0.200', isFitted: false });
    expect(rows[5]).toMatchObject({ solved: undefined, rms: '-' });
  });

  it('ignores those of other exposures', () => {
    // The last exposure is the first one of the next day.
    const rows = getCameraRows(
      [solution('gfa1', 1, true, 20), solution('gfa2', 900, true, 10)],
      [fwhm('gfa1', 900, 8), fwhm('gfa2', 900, 9)],
      keyword(rms, 12)
    );
    expect(rows[0]).toMatchObject({ solved: true, fwhm: '-', rms: '-' });
    expect(rows[1]).toMatchObject({ solved: undefined, fwhm: '-' });
    expect(getCameraRows([], [fwhm('gfa1', 1)], undefined)[0].fwhm).toBe('-');
  });
});

it('describes the offset of the field', () => {
  expect(getFieldOffset(undefined)).toBe(null);
  expect(getFieldOffset(keyword([0, 0, 0]))).toBe(null);
  expect(getFieldOffset(keyword([1.5, 0, -2]))).toBe('1.5″, 0″, -2″');
});

it('parses numbers', () => {
  expect(parseNumber(' -1.5')).toBe(-1.5);
  expect(parseNumber('')).toBe(null);
  expect(parseNumber('1,5')).toBe(null);
  expect(parseNumber('Infinity')).toBe(null);
});
