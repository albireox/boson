/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Header.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import Header, { parseCard } from './Header';

describe('parseCard', () => {
  it.each([
    ['BITPIX  =                   16 / bits', 'BITPIX', 16, 'bits'],
    ["NAME    = 'it''s a/b '  / text", 'NAME', "it's a/b", 'text'],
    ["EMPTY   = ''", 'EMPTY', '', ''],
    ['SIMPLE  =                    T', 'SIMPLE', true, ''],
    ['EXTEND  =                    F / no', 'EXTEND', false, 'no'],
    ['EXPTIME =             1.5D+02', 'EXPTIME', 150, ''],
    ['UNKNOWN =                      / none', 'UNKNOWN', null, 'none'],
    ['HISTORY   made = by hand', 'HISTORY', null, '  made = by hand'],
    ["HIERARCH ESO DET = 'x' / long", 'ESO DET', 'x', 'long'],
  ])('reads %s', (text, keyword, value, comment) => {
    expect(parseCard(text)).toEqual({ keyword, value, comment });
  });
});

describe('Header', () => {
  it('joins long strings', () => {
    const header = new Header(
      ["LONG    = 'one &'", "CONTINUE  'two&'", "CONTINUE  ' three' / end"].map(
        parseCard
      )
    );
    expect(header.cards).toEqual([
      { keyword: 'LONG', value: 'one two three', comment: 'end' },
    ]);
  });

  it('gets the values', () => {
    const header = new Header([parseCard('NAXIS   = 2'), parseCard("A = 'x'")]);
    expect(header.get('naxis')).toBe(2);
    expect(header.get('OTHER')).toBeUndefined();
    expect(header.getNumber('OTHER', 1)).toBe(1);
    expect(() => header.getNumber('OTHER')).toThrow('OTHER');
  });
});
