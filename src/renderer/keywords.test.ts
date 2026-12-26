/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: keywords.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { describe, expect, it } from 'vite-plus/test';
import { getFlag, getTccKeyword, parseStatusWord } from './keywords';

describe('keywords of the TCC', () => {
  it('uses the names of lcotcc at LCO', () => {
    expect(getTccKeyword('tcc.AxePos', 'LCO')).toBe('lcotcc.axePos');
    expect(getTccKeyword('tcc.SecDesOrient', 'LCO')).toBe(
      'lcotcc.secDesOrient'
    );
    expect(getTccKeyword('tcc.TCCPos', 'LCO')).toBe('lcotcc.tccPos');
  });

  it('does not change other names', () => {
    expect(getTccKeyword('tcc.AxePos', 'APO')).toBe('tcc.AxePos');
    expect(getTccKeyword('lcotcc.tccHA', 'LCO')).toBe('lcotcc.tccHA');
    expect(getTccKeyword('fliswarm.filename_bundle', 'LCO')).toBe(
      'fliswarm.filename_bundle'
    );
  });
});

describe('parseStatusWord', () => {
  it('reads status words as numbers or hexadecimal', () => {
    expect(parseStatusWord('0x2000')).toBe(8192);
    expect(parseStatusWord('0xaaaa000f')).toBe(2863267855);
    expect(parseStatusWord(8192)).toBe(8192);
    expect(parseStatusWord(-1)).toBeUndefined();
    expect(parseStatusWord(null)).toBeUndefined();
  });
});

function toKeyword(...values: Keyword['values']): Keyword {
  return { id: 1, date: 1, name: 'mcp.x', values, commander: null, code: 'i' };
}

describe('getFlag', () => {
  it('reads booleans, numbers, and text', () => {
    expect(getFlag(toKeyword(true))).toBe(true);
    expect(getFlag(toKeyword(0, 1), 1)).toBe(true);
    expect(getFlag(toKeyword('false'))).toBe(false);
    expect(getFlag(toKeyword('?'))).toBeUndefined();
    expect(getFlag(toKeyword())).toBeUndefined();
    expect(getFlag(undefined)).toBeUndefined();
  });
});
