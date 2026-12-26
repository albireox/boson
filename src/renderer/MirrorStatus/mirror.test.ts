/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: mirror.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { formatValues, parseMirrorState } from './mirror';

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

  it('is not known if the keyword is missing or incomplete', () => {
    expect(formatValues(undefined, 2, 0)).toEqual(['?', '?']);
    expect(formatValues(keyword([1]), 2, 0)).toEqual(['?', '?']);
  });
});

describe('mirror state', () => {
  it('computes the progress from the time', () => {
    expect(parseMirrorState(keyword(['Moving', 1, 2, 2.5, 10]))).toMatchObject({
      active: true,
      progress: 75,
      remaining: 2,
    });
  });

  it('uses the iterations if there is no time', () => {
    expect(parseMirrorState(keyword(['Homing', 1, 4, 0, 0])).progress).toBe(25);
  });

  it('accepts a missing keyword', () => {
    expect(parseMirrorState(undefined)).toMatchObject({
      state: 'Unknown',
      active: false,
      progress: 0,
    });
  });
});
