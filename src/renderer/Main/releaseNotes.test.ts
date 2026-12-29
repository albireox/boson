/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: releaseNotes.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { parseNotes, parseParts } from './releaseNotes';

describe('parseParts', () => {
  it('reads the styles and the links', () => {
    const url = 'https://github.com/albireox/boson/pull/78';
    expect(
      parseParts(`[#78](${url}): The _GFA sweep_ uses \`boson\`, **always**.`)
    ).toEqual([
      { text: '#78', url },
      { text: ': The ' },
      { text: 'GFA sweep', style: 'emphasis' },
      { text: ' uses ' },
      { text: 'boson', style: 'code' },
      { text: ', ' },
      { text: 'always', style: 'strong' },
      { text: '.' },
    ]);
  });

  it('only keeps the links to web pages', () => {
    expect(parseParts('[a](packages/README.md)')).toEqual([{ text: 'a' }]);
    expect(parseParts('[a](javascript:b)')).toEqual([{ text: 'a' }]);
  });

  it('leaves the rest as text', () => {
    for (const text of ['ffs_open and ffs_close', '2 * 3 * 4', '[a] (b)']) {
      expect(parseParts(text)).toEqual([{ text }]);
    }
  });
});

describe('parseNotes', () => {
  const parse = (notes: string) =>
    parseNotes(notes).map(({ kind, level, parts }) => [
      kind,
      level,
      parts.map(({ text }) => text).join(''),
    ]);

  it('reads the headings and the nested lists', () => {
    const notes = [
      '### 🚀 New',
      '',
      '- One:',
      '  - Two',
      '    - Three',
      '  - Four',
      '- Five',
      '### 🔧 Fixed',
      '- Six',
    ];
    const expected = [
      ['heading', 0, '🚀 New'],
      ['item', 0, 'One:'],
      ['item', 1, 'Two'],
      ['item', 2, 'Three'],
      ['item', 1, 'Four'],
      ['item', 0, 'Five'],
      ['heading', 0, '🔧 Fixed'],
      ['item', 0, 'Six'],
    ];
    expect(parse(notes.join('\n'))).toEqual(expected);
    // GitHub can return them with the ends of line of Windows.
    expect(parse(notes.join('\r\n'))).toEqual(expected);
  });

  it('joins the lines of a paragraph or an item', () => {
    expect(parse('One\ntwo\n\nThree\n\n- Four\n  five')).toEqual([
      ['paragraph', 0, 'One two'],
      ['paragraph', 0, 'Three'],
      ['item', 0, 'Four five'],
    ]);
    expect(parse('')).toEqual([]);
  });
});
