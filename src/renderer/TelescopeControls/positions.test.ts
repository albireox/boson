/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: positions.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  getPosition,
  POSITION_IDS,
  type PositionId,
  type TelescopeState,
} from './positions';

const OPEN: TelescopeState = { isOpen: true, az: 200, alt: 50, rot: 10 };
const CLOSED: TelescopeState = { ...OPEN, isOpen: false };
const UNKNOWN: TelescopeState = {
  isOpen: undefined,
  az: undefined,
  alt: undefined,
  rot: undefined,
};

const getAllowed = (state: TelescopeState) =>
  POSITION_IDS.filter((id) => getPosition(id, state).command !== undefined);

describe('getPosition', () => {
  it.each<[PositionId, string]>([
    ['stow', '121.0, 30.0 mount /rotAngle=0.0'],
    ['stow60', '121.0, 60.0 mount /rotAngle=0.0'],
    ['instrumentChange', '121.0, 90.0 mount /rotAngle=0.0'],
    ['all60', '60.0, 60.0 mount /rotAngle=60.0'],
    ['altitude45', '200.0, 45.0 mount /rotAngle=10.0'],
  ])('creates the command to go to %s', (id, text) => {
    expect(getPosition(id, OPEN).command).toBe(
      `tcc track ${text} /rotType=mount`
    );
  });

  it('only rotates at the zenith if it is there', () => {
    const get = (alt: number, isOpen = true) =>
      getPosition('zenith', { ...OPEN, isOpen, alt });
    expect(get(89.99, false).command).toBe(
      'tcc track 70.0, 90.0 mount /rotAngle=-30.0 /rotType=mount'
    );
    expect(get(89.9).command).toBeUndefined();
    expect(get(89.9).blockedReason).toBe('The altitude is not 90°');
  });

  it('only moves in altitude at the stow azimuth if the enclosure is closed', () => {
    expect(getAllowed(CLOSED)).toEqual(['altitude45']);
    expect(getAllowed({ ...CLOSED, az: 121.4 })).toEqual([
      'stow',
      'stow60',
      'instrumentChange',
      'altitude45',
    ]);
  });

  it('can go to the instrument change from the zenith', () => {
    expect(getAllowed({ ...CLOSED, alt: 90 })).toEqual([
      'instrumentChange',
      'zenith',
      'altitude45',
    ]);
  });

  it('is as if the enclosure were closed if it is not known', () => {
    expect(getAllowed({ ...OPEN, isOpen: undefined })).toEqual(['altitude45']);
    expect(getAllowed(UNKNOWN)).toEqual([]);
    expect(getPosition('stow', UNKNOWN).blockedReason).toContain('not known');
  });

  it('warns before changing only the altitude in the enclosure', () => {
    const get = (state: TelescopeState) =>
      getPosition('altitude45', state).warnings;
    expect(get(OPEN)).toEqual([]);
    expect(get({ ...CLOSED, az: 121 })).toEqual([]);
    expect(get(CLOSED)).toEqual(['The enclosure is closed.']);
    expect(get({ ...OPEN, isOpen: undefined })).toHaveLength(1);
  });
});
