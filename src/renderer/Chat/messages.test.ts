/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: messages.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  cleanText,
  formatMessageTime,
  getUserName,
  groupMessages,
  getMessageCommand,
  isTooLong,
  parseMessages,
  splitLinks,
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
  });

  it('sends the new lines as STUI does', () => {
    expect(getMessageCommand('\n a\n\n  b\tc\n')).toBe('msg a\v\v  b\tc');
  });

  it('cleans the text that is pasted', () => {
    expect(cleanText('a\r\nb\rc\n\nd\u2028e\vf')).toBe('a\nb\nc\n\nd\ne\nf');
    expect(cleanText('\x1b[1ma\0\tñ 🔭')).toBe('[1ma\tñ 🔭');
  });

  it('knows if a message is too long for the hub', () => {
    expect(isTooLong('a'.repeat(3800))).toBe(false);
    expect(isTooLong('a'.repeat(3801))).toBe(true);
    expect(isTooLong('🔭'.repeat(951))).toBe(true);
    expect(isTooLong('"'.repeat(1901))).toBe(true);
  });

  it('shows the messages with several lines', () => {
    const [message] = parseMessages(
      [keyword(1, ['2026-12-24T09:00:00', 'a\v\v  b\v'])],
      ''
    );
    expect(message.text).toBe('a\n\n  b');
    expect(parseMessages([keyword(1, ['', '\v'])], '')).toEqual([]);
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

  it('starts a new group after a pause', () => {
    const grouped = groupMessages(
      parseMessages(
        [
          keyword(1, ['2026-12-24T09:00:00', 'a']),
          keyword(2, ['2026-12-24T09:05:00', 'b']),
          keyword(3, ['2026-12-24T09:10:01', 'c']),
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

  it('formats the time in UTC', () => {
    expect(formatMessageTime(Date.UTC(2026, 11, 24, 9, 5, 59))).toBe(
      '09:05 UTC'
    );
  });

  it('finds the links', () => {
    const getLinks = (text: string) => {
      const parts = splitLinks(text);
      expect(parts.map((part) => part.text).join('')).toBe(text);
      return parts.filter(({ isLink }) => isLink).map((part) => part.text);
    };
    expect(getLinks('no links, file:///etc or www.sdss.org')).toEqual([]);
    expect(getLinks('')).toEqual([]);
    expect(getLinks('https://')).toEqual([]);
    expect(
      getLinks('See https://a.org/b?c=1,2#d.\nAnd (http://b.org/x), ok?')
    ).toEqual(['https://a.org/b?c=1,2#d', 'http://b.org/x']);
    expect(getLinks('https://a.org/b_(c)')).toEqual(['https://a.org/b_(c)']);
  });
});
