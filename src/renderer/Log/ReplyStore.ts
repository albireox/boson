/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: ReplyStore.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Reply } from 'renderer/api';

/** Called with the new replies, or with `null` if everything has changed. */
type Listener = (added: Reply[] | null) => void;

/** All the replies that can be shown in a log window, regardless of the filters. */
export default class ReplyStore {
  /** Oldest first. Do not modify. */
  replies: Reply[] = [];

  /**
   * Actors that have sent any reply, except internal ones, since those include the
   * hub. Replaced when there is a new one.
   */
  actors: string[] = [];

  private readonly maxReplies: number;

  private readonly listeners = new Set<Listener>();

  constructor(maxReplies: number) {
    this.maxReplies = maxReplies;
  }

  /** Adds replies, ignoring the ones that we already have. */
  add(incoming: Reply[]) {
    const lastId = this.replies.at(-1)?.id ?? 0;
    const added = incoming.filter((reply) => reply.id > lastId);
    if (added.length === 0) return;

    this.replies = this.replies.concat(added);

    // Remove many at a time since the listeners need to start over.
    const trim = this.replies.length > this.maxReplies * 1.1;
    if (trim) this.replies = this.replies.slice(-this.maxReplies);

    const actors = new Set(this.actors);
    added.forEach((reply) => {
      if (!reply.internal) actors.add(reply.sender);
    });
    if (actors.size > this.actors.length) this.actors = Array.from(actors);

    this.notify(trim ? null : added);
  }

  /** The replies received after one, by its identifier. */
  getAfter(id: number) {
    const count = this.replies.length;
    let start = count;
    // They are normally only a few.
    while (start > 0 && this.replies[start - 1].id > id) start -= 1;
    return this.replies.slice(start);
  }

  clear() {
    this.replies = [];
    this.notify(null);
  }

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private notify(added: Reply[] | null) {
    this.listeners.forEach((listener) => listener(added));
  }
}
