/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: bossIcc.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  canAbort,
  getAbortCommands,
  getExposeCommand,
  getExposeProblem,
  getRawCommand,
  isExposureActive,
} from './bossIcc';

const OLD = [undefined, '', 'unknown', '6.0.4', '6.0.5a1'];
const NEW = ['7.0.0a1', '7.0.0', '7.1.0'];

const state = (name: unknown): Keyword => ({
  id: 1,
  date: 1,
  name: 'boss.exposureState',
  values: [name, 0, 0],
  commander: null,
  code: 'i',
});

describe('exposures at APO', () => {
  it.each(OLD)('uses the previous syntax with version %s', (version) => {
    const get = (flavour: 'object' | 'arc' | 'flat', time: number) =>
      getExposeCommand({ flavour, time, count: 1 }, version);
    expect(get('object', 900)).toBe('boss exposure science itime=900');
    expect(get('arc', 4.5)).toBe('boss exposure arc itime=4.5');
    expect(get('flat', 25)).toBe('boss exposure flat itime=25');
    expect(getExposeCommand({ flavour: 'bias', count: 1 }, version)).toBe(
      'boss exposure bias'
    );
    expect(getAbortCommands(version)).toEqual([
      'boss exposure abort',
      'boss clearExposure',
    ]);
  });

  it.each(NEW)('uses the POSIX syntax with version %s', (version) => {
    const get = (flavour: 'object' | 'arc' | 'flat', time: number) =>
      getExposeCommand({ flavour, time, count: 1 }, version);
    expect(get('object', 900)).toBe('boss exposure science --itime 900');
    expect(get('arc', 4.5)).toBe('boss exposure arc --itime 4.5');
    expect(get('flat', 25)).toBe('boss exposure flat --itime 25');
    expect(getExposeCommand({ flavour: 'bias', count: 1 }, version)).toBe(
      'boss exposure bias'
    );
    expect(getAbortCommands(version)).toEqual([
      'boss exposure abort',
      'boss clear-exposure',
    ]);
  });

  it('only exposes if the cameras are idle', () => {
    for (const version of ['6.0.4', '7.0.0a1']) {
      const get = (keyword?: Keyword) => getExposeProblem(keyword, version);
      expect(get(state('IDLE'))).toBeUndefined();
      expect(get(undefined)).toContain('boss status');
      expect(get(state(null))).toContain('boss status');
      expect(get(state('READING'))).toContain('reading');
      expect(get(state('LEGIBLE'))).toContain('not been read');
    }
  });

  it('explains how to discard an aborted exposure', () => {
    const aborted = state('ABORTED');
    expect(getExposeProblem(aborted, '6.0.4')).toContain('boss clearExposure');
    const problem = getExposeProblem(aborted, '7.0.0a1');
    expect(problem).toContain('boss clear-exposure');
    // The image of a readout that failed is lost if it is cleared.
    expect(problem).toContain('recoverable');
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

describe('isExposureActive', () => {
  it('is until the exposure is read or aborted', () => {
    const get = (state: string) =>
      isExposureActive({ values: [state, 0, 0] } as unknown as Keyword);
    for (const name of ['FLUSHING', 'INTEGRATING', 'LEGIBLE', 'READING']) {
      expect(get(name), name).toBe(true);
    }
    expect(get('IDLE')).toBe(false);
    expect(get('ABORTED')).toBe(false);
    expect(isExposureActive(undefined)).toBe(false);
  });
});

describe('other commands at APO', () => {
  it('depend on the version', () => {
    // See `docs/legacy.md`, in bossICC.
    const dark = { flavour: 'dark', time: 20, count: 1 } as const;
    expect(getExposeCommand(dark, '6.0.4')).toBe('boss exposure dark itime=20');
    expect(getExposeCommand(dark, '7.0.0')).toBe(
      'boss exposure dark --itime 20'
    );
    expect(getRawCommand('1 tcheck 2 tcheck', undefined)).toBe(
      'boss sp1cam raw=1 tcheck 2 tcheck'
    );
    expect(getRawCommand('1 tcheck 2 tcheck', '7.0.0')).toBe(
      'boss sp1cam --raw "1 tcheck 2 tcheck"'
    );
  });
});
