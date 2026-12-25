/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: bossIcc.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { canAbort, getExposeCommand, getExposeProblem } from './bossIcc';

const state = (name: unknown): Keyword => ({
  id: 1,
  date: 1,
  name: 'boss.exposureState',
  values: [name, 0, 0],
  commander: null,
  code: 'i',
});

describe('exposures at APO', () => {
  it('creates the commands', () => {
    const get = (flavour: 'object' | 'arc' | 'flat', time: number) =>
      getExposeCommand({ flavour, time, count: 1 });
    expect(get('object', 900)).toBe('boss exposure science itime=900');
    expect(get('arc', 4.5)).toBe('boss exposure arc itime=4.5');
    expect(get('flat', 25)).toBe('boss exposure flat itime=25');
    expect(getExposeCommand({ flavour: 'bias', count: 1 })).toBe(
      'boss exposure bias'
    );
  });

  it('only exposes if the cameras are idle', () => {
    expect(getExposeProblem(state('IDLE'))).toBeUndefined();
    expect(getExposeProblem(undefined)).toContain('boss status');
    expect(getExposeProblem(state(null))).toContain('boss status');
    expect(getExposeProblem(state('READING'))).toContain('reading');
    expect(getExposeProblem(state('ABORTED'))).toContain('clearExposure');
    expect(getExposeProblem(state('LEGIBLE'))).toContain('not been read');
  });

  it('only stops them while integrating', () => {
    for (const name of ['INTEGRATING', 'PAUSED']) {
      expect(canAbort(state(name)), name).toBe(true);
    }
    for (const name of [
      'IDLE',
      'FLUSHING',
      'PREREADING',
      'READING',
      'LEGIBLE',
      'ABORTED',
    ]) {
      expect(canAbort(state(name)), name).toBe(false);
    }
    expect(canAbort(undefined)).toBe(false);
  });
});
