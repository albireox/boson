/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ReplyStore.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Reply } from 'renderer/api';
import { describe, expect, it, vi } from 'vite-plus/test';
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

  it('returns the replies after one', () => {
    const replies = new ReplyStore(10);
    expect(replies.getAfter(0)).toEqual([]);
    replies.add([1, 2, 5].map((id) => makeReply(id)));
    expect(ids(replies.getAfter(0))).toEqual([1, 2, 5]);
    expect(ids(replies.getAfter(3))).toEqual([5]);
    expect(ids(replies.getAfter(5))).toEqual([]);
  });
});
