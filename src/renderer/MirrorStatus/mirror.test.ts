/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: mirror.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { formatValues, getMirrorState } from './mirror';

const keyword = (values: unknown[]): Keyword => ({
  id: 1,
  date: 0,
  name: 'tcc.PrimState',
  values,
  commander: null,
  code: 'i',
});

describe('values', () => {
  it('keeps the positions of missing values', () => {
    expect(formatValues(keyword([1.234, null, 3, 4, 5]), 5, 2)).toEqual([
      '1.23',
      '?',
      '3.00',
      '4.00',
      '5.00',
    ]);
    expect(formatValues(keyword([1.6, 2, 3, 4, 5]), 5, 0)[0]).toBe('2');
  });

  it('separates the thousands', () => {
    const values = keyword([-12345678, 1234.4, 999, -0.3, null]);
    expect(formatValues(values, 5, 0, true)).toEqual([
      '-12,345,678',
      '1,234',
      '999',
      '0',
      '?',
    ]);
    expect(formatValues(keyword([-1234.567, 8]), 2, 2, true)).toEqual([
      '-1,234.57',
      '8.00',
    ]);
    expect(formatValues(keyword([-1234.567]), 1, 2)).toEqual(['-1234.57']);
  });

  it('is not known if the keyword is missing or incomplete', () => {
    expect(formatValues(undefined, 2, 0)).toEqual(['?', '?']);
    expect(formatValues(keyword([1]), 2, 0)).toEqual(['?', '?']);
  });
});

describe('mirror state', () => {
  it('computes the progress from the time', () => {
    const state = keyword(['Moving', 1, 2, 2.5, 10]);
    expect(getMirrorState(state, true)).toMatchObject({
      text: 'Moving',
      color: 'warning',
      active: true,
      percent: 75,
      iterations: '1/2',
      remaining: '2 s',
    });
  });

  it('uses the iterations if there is no time', () => {
    for (const time of [0, null, NaN]) {
      const state = keyword(['Homing', 1, 4, time, time]);
      expect(getMirrorState(state, true)).toMatchObject({
        percent: 25,
        remaining: '?',
      });
    }
  });

  it('does not have a time or colour if it is done', () => {
    expect(getMirrorState(keyword(['Done', 0, 1, 0, 0]), true)).toMatchObject({
      text: 'Done',
      color: undefined,
      active: false,
      iterations: '0/1',
      remaining: '-',
    });
    const state = keyword(['Done', 0, 0, 0, 0]);
    expect(getMirrorState(state, true).iterations).toBe('-');
  });

  it('shows the problems', () => {
    const failed = keyword(['Failed', 2, 2, 0, 0]);
    expect(getMirrorState(failed, true).color).toBe('error');
    const notHomed = keyword(['NotHomed', 0, 0, 0, 0]);
    expect(getMirrorState(notHomed, true)).toMatchObject({
      text: 'Not homed',
      color: 'error',
    });
  });

  it('is neutral if it is not current', () => {
    const state = keyword(['Moving', 1, 2, 2.5, 10]);
    expect(getMirrorState(state, false)).toMatchObject({
      text: 'Moving',
      color: undefined,
      active: false,
      remaining: '?',
    });
  });

  it('accepts a missing keyword', () => {
    expect(getMirrorState(undefined, false)).toMatchObject({
      text: 'Unknown',
      color: undefined,
      active: false,
      iterations: '?',
      remaining: '?',
    });
  });
});
