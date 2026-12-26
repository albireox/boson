/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: telescope.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { getTelescopeState } from './telescope';

const states = (...values: unknown[]): Keyword => ({
  id: 1,
  date: 0,
  name: 'tcc.AxisCmdState',
  values,
  commander: null,
  code: 'i',
});

describe('getTelescopeState', () => {
  it.each([
    [['Tracking', 'Tracking', 'Tracking'], 'Tracking', 'success'],
    [['Tracking', 'Tracking', 'NotAvailable'], 'Tracking', 'success'],
    [['Tracking', 'Slewing', 'Tracking'], 'Slewing', 'warning'],
    [['Halted', 'Halted', 'Halted'], 'Halted', undefined],
    [['Tracking', 'Tracking', 'Halted'], 'Tracking / Halted', 'warning'],
    [[], 'Unknown', undefined],
  ])('describes %s', (values, text, color) => {
    expect(getTelescopeState(states(...values))).toEqual(
      color ? { text, color } : { text }
    );
  });

  it('may not be known', () => {
    expect(getTelescopeState(undefined)).toEqual({ text: 'Unknown' });
  });
});
