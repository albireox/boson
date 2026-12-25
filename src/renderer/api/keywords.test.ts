/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: keywords.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { KeywordStore } from './keywords';
import type { ConnectionState, Keyword } from './types';

const watch = vi.fn<(names: string[]) => Promise<Keyword[]>>();

let store: KeywordStore;

function makeKeyword(id: number, name: string, value: unknown): Keyword {
  return { id, date: id, name, values: [value], commander: null, code: 'i' };
}

function connect(connectedAt: number, host = 'hub') {
  store.setConnection(makeStatus('connected', connectedAt, host));
}

function makeStatus(
  state: ConnectionState,
  connectedAt: number | null = null,
  host = 'hub'
) {
  return {
    state,
    observatory: 'APO',
    user: '',
    host,
    port: 1,
    connectedAt,
    message: null,
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  watch.mockReset().mockResolvedValue([]);
  store = new KeywordStore(watch);
});

describe('KeywordStore', () => {
  it('requests the keywords together and only once', async () => {
    watch.mockResolvedValue([makeKeyword(1, 'hal.stages', 'slew')]);
    const listener = vi.fn();
    store.subscribe(['hal.stages'], listener);
    store.subscribe(['hal.stages', 'tcc.axePos'], vi.fn());
    await settle();
    expect(watch.mock.calls).toEqual([[['hal.stages', 'tcc.axePos']]]);
    expect(store.get('hal.stages')?.values).toEqual(['slew']);
    expect(listener).toHaveBeenCalledOnce();

    store.subscribe(['hal.stages'], vi.fn());
    await settle();
    expect(watch).toHaveBeenCalledOnce();
  });

  it('forgets the values of the other observatory in the same port', () => {
    connect(100);
    store.add([makeKeyword(1, 'hal.stages', 'slew')]);
    store.setConnection({
      ...makeStatus('connected', 200),
      observatory: 'LCO',
    });
    expect(store.get('hal.stages')).toBeUndefined();
  });

  it('requests them again in each connection', async () => {
    store.subscribe(['hal.stages'], vi.fn());
    await settle();
    connect(100);
    connect(100);
    store.setConnection(makeStatus('reconnecting'));
    connect(200);
    await settle();
    expect(watch).toHaveBeenCalledTimes(2);
    connect(300);
    await settle();
    expect(watch).toHaveBeenCalledTimes(3);
  });

  it('forgets the values of other servers', () => {
    const listener = vi.fn();
    store.subscribe(['hal.stages'], listener);
    store.setConnection(makeStatus('disconnected', null, ''));
    connect(100);
    store.add([makeKeyword(1, 'hal.stages', 'slew')]);
    store.setConnection(makeStatus('disconnected', null, ''));
    connect(200);
    expect(store.get('hal.stages')).toBeDefined();
    expect(listener).toHaveBeenCalledTimes(1);

    connect(300, 'other');
    expect(store.get('hal.stages')).toBeUndefined();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('delivers all the values, but not old ones', () => {
    const values: unknown[] = [];
    const listener = vi.fn();
    store.add([makeKeyword(5, 'msg.msg', 'a')]);
    store.subscribe(['msg.msg'], listener);
    const stop = store.listen(['msg.msg'], ({ values: [value] }) =>
      values.push(value)
    );
    store.add([
      makeKeyword(4, 'msg.msg', 'old'),
      makeKeyword(5, 'msg.msg', 'a'),
      makeKeyword(6, 'msg.msg', 'b'),
      makeKeyword(7, 'msg.msg', 'c'),
    ]);
    expect(values).toEqual(['a', 'b', 'c']);
    expect(listener).toHaveBeenCalledOnce();

    stop();
    store.add([makeKeyword(8, 'msg.msg', 'd')]);
    expect(values).toHaveLength(3);
  });
});
