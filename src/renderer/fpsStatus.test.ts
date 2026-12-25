/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: fpsStatus.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from './api';
import { getConfigurationId, getFpsCold, getFpsState } from './fpsStatus';

function keyword(values: unknown[]): Keyword {
  return { id: 1, date: 1, name: 'x.y', values, commander: null, code: 'i' };
}

describe('FPS', () => {
  it('gets the state of the FPS', () => {
    const yes = keyword([true]);
    const no = keyword([false]);
    expect(getFpsState(undefined, undefined, undefined)).toBeUndefined();
    expect(getFpsState(keyword(['0x2']), yes, yes)).toBe('locked');
    expect(getFpsState(keyword(['0x1f']), yes, no)).toBe('moving');
    expect(getFpsState(keyword(['0x1']), yes, no)).toBe('folded');
    expect(getFpsState(keyword([2]), no, no)).toBe('moving');
    expect(getFpsState(undefined, no, no)).toBe('configured');
  });

  it('gets whether it is cold', () => {
    expect(getFpsCold(undefined)).toBeUndefined();
    expect(getFpsCold(keyword(['0x11']))).toBeUndefined();
    expect(getFpsCold(keyword(['0x21']))).toBe('Cold');
    expect(getFpsCold(keyword(['0x41']))).toBe('Very cold');
  });

  it('gets the configuration', () => {
    expect(getConfigurationId(keyword([12345, 6789]))).toBe(12345);
    for (const value of [-999, 'None', null]) {
      expect(getConfigurationId(keyword([value, 6789]))).toBeUndefined();
    }
    expect(getConfigurationId(undefined)).toBeUndefined();
  });
});
