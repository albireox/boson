/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: keywords.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { ConnectionStatus, Keyword } from './types';

type KeywordHandler = (keyword: Keyword) => void;

/**
 * The values of the keywords that a window uses. They are requested when something
 * subscribes to them, and again each time that boson connects.
 */
export class KeywordStore {
  /** Asks the backend for the changes in some keywords. Returns the current values. */
  private readonly watch: (names: string[]) => Promise<Keyword[]>;

  private readonly last = new Map<string, Keyword>();

  private readonly watched = new Set<string>();

  /** Keywords that have not been requested yet. */
  private readonly requested = new Set<string>();

  private readonly listeners = new Map<string, Set<() => void>>();

  private readonly handlers = new Map<string, Set<KeywordHandler>>();

  /** The last server, and when we connected to it. */
  private server: string | null = null;

  private connectedAt: number | null = null;

  constructor(watch: (names: string[]) => Promise<Keyword[]>) {
    this.watch = watch;
  }

  get(name: string): Keyword | undefined {
    return this.last.get(name);
  }

  /** Calls the listener when any of the keywords changes. */
  subscribe(names: readonly string[], listener: () => void) {
    return this.register(this.listeners, names, listener);
  }

  /**
   * Calls the handler with the current value of each keyword, if there is one, and then
   * with every new value. The difference with `subscribe` is that it does not miss any
   * when several arrive at the same time.
   */
  listen(names: readonly string[], handler: KeywordHandler) {
    const unsubscribe = this.register(this.handlers, names, handler);
    for (const name of names) {
      const keyword = this.last.get(name);
      if (keyword) handler(keyword);
    }
    return unsubscribe;
  }

  /** Adds values received from the backend, ignoring those that we already have. */
  add(keywords: Keyword[]) {
    const changed = new Set<() => void>();

    for (const keyword of keywords) {
      const { name } = keyword;
      if (keyword.id <= (this.last.get(name)?.id ?? 0)) continue;

      this.last.set(name, keyword);
      this.handlers.get(name)?.forEach((handler) => handler(keyword));
      this.listeners.get(name)?.forEach((listener) => changed.add(listener));
    }

    changed.forEach((listener) => listener());
  }

  setConnection(status: ConnectionStatus) {
    const { state, observatory, host, port, connectedAt } = status;
    // The tunnels to both observatories can use the same port.
    const server = `${observatory}/${host}:${port}`;
    // The status does not have a server until the first connection, or after closing it.
    if (host !== '' && server !== this.server) {
      if (this.server !== null) this.clear();
      this.server = server;
    }

    const isNew = state === 'connected' && connectedAt !== this.connectedAt;
    this.connectedAt = state === 'connected' ? connectedAt : null;
    if (isNew) this.request(this.watched);
  }

  /** The values from other server are not valid any more. */
  private clear() {
    this.last.clear();
    new Set(
      [...this.listeners.values()].flatMap((listeners) => [...listeners])
    ).forEach((listener) => listener());
  }

  private register<T>(
    registry: Map<string, Set<T>>,
    names: readonly string[],
    item: T
  ) {
    for (const name of names) {
      const items = registry.get(name) ?? new Set();
      registry.set(name, items.add(item));
    }
    this.request(names.filter((name) => !this.watched.has(name)));

    return () => {
      names.forEach((name) => registry.get(name)?.delete(item));
    };
  }

  /** Requests some keywords, together with any others requested at the same time. */
  private request(names: Iterable<string>) {
    const isFirst = this.requested.size === 0;
    for (const name of names) {
      this.watched.add(name);
      this.requested.add(name);
    }
    if (!isFirst || this.requested.size === 0) return;

    queueMicrotask(() => {
      const requested = [...this.requested];
      this.requested.clear();
      this.watch(requested)
        .then((keywords) => this.add(keywords))
        .catch(console.error);
    });
  }
}
