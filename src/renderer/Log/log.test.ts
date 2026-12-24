/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: log.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Reply } from 'renderer/api';
import { describe, expect, it, vi } from 'vite-plus/test';
import { type ConfigIface, defaultLogConfig } from './Context';
import { createFilter } from './filter';
import ReplyStore from './ReplyStore';

function makeReply(id: number, reply: Partial<Reply> = {}): Reply {
  return {
    id,
    date: 0,
    sender: 'hal',
    commander: null,
    commandId: null,
    code: 'i',
    internal: false,
    mine: false,
    keywords: { n: [id] },
    text: `.hal hal i n=${id}`,
    ...reply,
  };
}

describe('createFilter', () => {
  const accepts = (
    reply: Partial<Reply>,
    config: Partial<ConfigIface> = {},
    showInternal = false
  ) =>
    createFilter(
      { ...defaultLogConfig, ...config },
      showInternal
    )(makeReply(1, reply));

  it('hides debug messages by default', () => {
    expect(accepts({ code: 'd' })).toBe(false);
    expect(accepts({ code: 'd' }, { codes: new Set(['d']) })).toBe(true);
  });

  it('shows the state of the commands as info, and failures as errors', () => {
    const info = { codes: new Set(['i']) };
    const error = { codes: new Set(['e']) };
    for (const code of ['s', '>', ':'] as const) {
      expect(accepts({ code }, info)).toBe(true);
      expect(accepts({ code }, error)).toBe(false);
    }
    for (const code of ['f', '!'] as const) {
      expect(accepts({ code }, info)).toBe(false);
      expect(accepts({ code }, error)).toBe(true);
    }
  });

  it('filters by actor and internal', () => {
    expect(accepts({}, { actors: new Set(['jaeger']) })).toBe(false);
    expect(accepts({}, { actors: new Set(['hal']) })).toBe(true);
    expect(accepts({ internal: true })).toBe(false);
    expect(accepts({ internal: true }, {}, true)).toBe(true);
  });

  it('searches only if showing matches', () => {
    const search = { searchText: 'n=[0-9]', searchShowMatched: true };
    expect(accepts({}, { ...search, searchShowMatched: false })).toBe(true);
    expect(accepts({}, search)).toBe(false);
    expect(accepts({}, { ...search, searchUseRegEx: true })).toBe(true);
  });

  it('accepts incomplete regular expressions', () => {
    const search = {
      searchText: 'f(',
      searchShowMatched: true,
      searchUseRegEx: true,
    };
    expect(accepts({ text: 'f(x)' }, search)).toBe(true);
    expect(accepts({ text: 'fx' }, search)).toBe(false);
  });
});

describe('ReplyStore', () => {
  const ids = (replies: Reply[]) => replies.map((reply) => reply.id);

  it('ignores repeated replies', () => {
    const replies = new ReplyStore(10);
    const listener = vi.fn();
    replies.subscribe(listener);

    replies.add([makeReply(1), makeReply(2)]);
    replies.add([makeReply(2), makeReply(3)]);
    replies.add([makeReply(3)]);

    expect(ids(replies.replies)).toEqual([1, 2, 3]);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(ids(listener.mock.calls[1][0])).toEqual([3]);
  });

  it('limits the number of replies', () => {
    const replies = new ReplyStore(10);
    const listener = vi.fn();
    replies.subscribe(listener);

    for (let id = 1; id <= 11; id += 1) replies.add([makeReply(id)]);
    expect(replies.replies).toHaveLength(11);

    replies.add([makeReply(12)]);
    expect(ids(replies.replies)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(listener).toHaveBeenLastCalledWith(null);
  });

  it('keeps the actors when cleared', () => {
    const replies = new ReplyStore(10);
    replies.add([
      makeReply(1),
      makeReply(2, { sender: 'jaeger' }),
      makeReply(2, { sender: 'keys_hal', internal: true }),
    ]);
    const { actors } = replies;
    replies.add([makeReply(3)]);
    expect(replies.actors).toBe(actors);

    replies.clear();
    expect(replies.replies).toEqual([]);
    expect(replies.actors).toEqual(['hal', 'jaeger']);
  });
});
