/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: isExposing.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import isExposing from './isExposing';

function keyword(...values: string[]): Keyword {
  return {
    id: 1,
    date: 1,
    name: '',
    values,
    commander: null,
    code: 'i',
  };
}

describe('isExposing', () => {
  const boss = (state: string, readingOk?: boolean) =>
    isExposing(
      { boss: keyword(state), yao: keyword('EXPOSING'), apogee: undefined },
      'APO',
      { readingOk }
    );
  const yao = (states: string[], readingOk?: boolean) =>
    isExposing(
      {
        boss: keyword('EXPOSING'),
        yao: keyword(...states),
        apogee: undefined,
      },
      'LCO',
      { readingOk }
    );

  it('uses the spectrograph of each observatory', () => {
    expect(boss('IDLE')).toBe(false);
    expect(boss('INTEGRATING')).toBe(true);
    expect(boss('READING')).toBe(false);
    expect(boss('READING', false)).toBe(true);
    expect(yao(['IDLE', 'POWERON'])).toBe(false);
    expect(yao(['IDLE', 'READOUT_PENDING', 'POWERON'])).toBe(true);
    expect(yao(['READOUT_PENDING', 'READING'])).toBe(false);
    expect(yao(['READOUT_PENDING', 'READING'], false)).toBe(true);
    expect(yao(['EXPOSING', 'READOUT_PENDING'])).toBe(true);
  });

  it('can check a single camera', () => {
    const states = {
      boss: keyword('IDLE'),
      yao: undefined,
      apogee: keyword('Exposing'),
    };
    expect(isExposing(states, 'APO')).toBe(true);
    expect(isExposing(states, 'APO', { camera: 'boss' })).toBe(false);
    expect(isExposing(states, 'APO', { camera: 'apogee' })).toBe(true);
    expect(
      isExposing({ boss: undefined, yao: undefined, apogee: undefined }, 'APO')
    ).toBe(false);
  });
});
