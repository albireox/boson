/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: messages.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  getUserName,
  groupMessages,
  getMessageCommand,
  parseMessages,
  toSingleLine,
} from './messages';

function keyword(
  id: number,
  values: unknown[],
  commander: string | null = 'APO.Jose'
): Keyword {
  return { id, date: 1000, name: 'msg.msg', values, commander, code: ':' };
}

describe('messages', () => {
  it('builds the command without changing the text', () => {
    expect(getMessageCommand(`it's "a" \\ test; ok=1`)).toBe(
      `msg it's "a" \\ test; ok=1`
    );
    expect(toSingleLine('a\r\nb\nc')).toBe('a b c');
  });

  it('gets the name of the user', () => {
    expect(getUserName('APO.Jose')).toBe('Jose');
    expect(getUserName('Jose')).toBe('Jose');
    expect(getUserName('Jose-boson-0a1b2c3d.msg')).toBe('Jose');
  });

  it('parses and sorts the messages', () => {
    const messages = parseMessages(
      [
        keyword(2, ['2026-12-24T10:00:00', 'second'], 'APO.Other'),
        keyword(1, ['2026-12-24T09:00:00', 'first']),
        keyword(3, ['2026-12-24T11:00:00']),
        keyword(4, ['not a date', 'no date'], null),
      ],
      'APO.Jose'
    );
    expect(messages.map((m) => [m.text, m.author, m.mine])).toEqual([
      ['no date', '?', false],
      ['first', 'Jose', true],
      ['second', 'Other', false],
    ]);
    expect(messages[1].date).toBe(Date.UTC(2026, 11, 24, 9));
    expect(messages[0].date).toBe(1000);
  });

  it('groups consecutive messages of the same author', () => {
    const grouped = groupMessages(
      parseMessages(
        [
          keyword(1, ['2026-12-24T09:00:00', 'a']),
          keyword(2, ['2026-12-24T09:00:01', 'b']),
          keyword(3, ['2026-12-24T09:00:02', 'c'], 'APO.Other'),
        ],
        ''
      )
    );
    expect(grouped.map((m) => [m.first, m.last])).toEqual([
      [true, false],
      [false, true],
      [true, true],
    ]);
  });
});
