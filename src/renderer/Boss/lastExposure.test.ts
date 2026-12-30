/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: lastExposure.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { describe, expect, it } from 'vite-plus/test';
import { formatCurrent, formatLast } from './lastExposure';

const keyword = (...values: unknown[]) => ({ values }) as Keyword;

describe('formatCurrent', () => {
  it('has what is known', () => {
    const flat = keyword(409281, 'flat');
    expect(formatCurrent(409281, flat, 1)).toBe('Current: 409282 (Flat)');
    expect(formatCurrent(20, keyword(20, '?'))).toBe('Current: 20 (?)');
    expect(formatCurrent(undefined, keyword(null, 'object'), 1)).toBe(
      'Current: ? (Object)'
    );
    expect(formatCurrent(undefined, keyword(null, '?'))).toBe('Current: ?');
    expect(formatCurrent(undefined, undefined)).toBe('Current: ?');
  });
});

describe('formatLast', () => {
  it('has the number of the files and the flavour', () => {
    expect(formatLast(409280, keyword(409280, 'arc'), 1)).toBe(
      'Last: 409281 (Arc)'
    );
    expect(formatLast(20, keyword(20, 'dark'))).toBe('Last: 20 (Dark)');
  });

  it('does not use the flavour of other exposure', () => {
    expect(formatLast(21, keyword(20, 'dark'))).toBe('Last: 21 (?)');
    expect(formatLast(21, undefined)).toBe('Last: 21 (?)');
    expect(formatLast(undefined, keyword(20, 'dark'))).toBeUndefined();
  });
});
