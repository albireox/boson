/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: model.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  getFileName,
  getFpsState,
  getSnapshots,
  getLockingPositioner,
  matchesPositioner,
} from './model';

function keyword(values: unknown[], id = 1): Keyword {
  return { id, date: id, name: 'x.y', values, commander: null, code: 'i' };
}

describe('snapshots', () => {
  it('lists the snapshots without repeating them', () => {
    expect(
      getSnapshots([
        keyword(['/a/2.pdf'], 2),
        keyword(['/a/1.pdf'], 1),
        keyword(['/a/2.pdf'], 3),
        keyword([], 4),
        keyword([null], 5),
      ])
    ).toEqual(['/a/1.pdf', '/a/2.pdf']);
    expect(getFileName('/a/b/1.pdf')).toBe('1.pdf');
  });

  it('finds positioners', () => {
    expect(matchesPositioner('P0123', '123')).toBe(true);
    expect(matchesPositioner('P0012', '12')).toBe(true);
    expect(matchesPositioner('P0001', '1')).toBe(true);
    expect(matchesPositioner('P1234', '1234')).toBe(true);
    expect(matchesPositioner('P0123', '12')).toBe(false);
    expect(matchesPositioner('P0123', '')).toBe(false);
  });

  it('gets the positioner that locks the FPS', () => {
    expect(getLockingPositioner(keyword([true]), keyword([12, 13]))).toBe('12');
    expect(
      getLockingPositioner(keyword([false]), keyword([12]))
    ).toBeUndefined();
    expect(getLockingPositioner(keyword([true]), keyword([]))).toBeUndefined();
    expect(getLockingPositioner(undefined, undefined)).toBeUndefined();
  });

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
});
