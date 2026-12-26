/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: store.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { Store } from './store';

const DEFAULTS = {
  connection: { host: 'localhost', exchange: 'sdss_exchange' },
  profiles: { Local: { host: 'localhost' } },
};

const backend = {
  set: vi.fn(() => Promise.resolve()),
  delete: vi.fn(() => Promise.resolve()),
  clear: vi.fn(() => Promise.resolve()),
};

let store: Store;

beforeEach(() => {
  vi.clearAllMocks();
  store = new Store(DEFAULTS, DEFAULTS, backend);
});

describe('Store', () => {
  it('sets values without changing the previous ones', () => {
    const connection = store.get('connection');
    const profiles = store.get('profiles');

    store.set('connection.host', 'other');
    store.set('log.config.1', { actors: ['hal'] });

    expect(store.get('connection.host')).toBe('other');
    expect(store.get('log.config.1.actors')).toEqual(['hal']);
    expect(connection).toEqual(DEFAULTS.connection);
    // Unrelated values must be the same object, or React would render them again.
    expect(store.get('profiles')).toBe(profiles);
    expect(backend.set).toHaveBeenCalledWith('connection.host', 'other');
  });

  it('merges objects with their defaults', () => {
    store.set('connection', { host: 'other' });
    expect(store.get('connection')).toEqual({
      host: 'other',
      exchange: 'sdss_exchange',
    });
    expect(backend.set).toHaveBeenCalledWith('connection', { host: 'other' });
  });

  it('restores the defaults or removes the key', () => {
    store.set('profiles.Local', { host: 'changed' });
    store.set('profiles.Other', { host: 'other' });
    store.delete('profiles.Local');
    store.delete('profiles.Other');
    expect(store.get('profiles')).toEqual(DEFAULTS.profiles);

    store.set('connection.host', 'other');
    store.clear();
    expect(store.get('connection')).toEqual(DEFAULTS.connection);
  });

  it('applies changes from other windows', () => {
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.applyChange({ key: 'connection.host', value: 'other' });
    expect(store.get('connection.host')).toBe('other');

    // Null means that there is no value.
    store.applyChange({ key: 'profiles.Local', value: null });
    expect(store.get('profiles')).toEqual({});

    store.applyChange({ key: '', value: DEFAULTS });
    expect(store.get('connection.host')).toBe('localhost');

    expect(listener).toHaveBeenCalledTimes(3);
    expect(backend.set).not.toHaveBeenCalled();

    unsubscribe();
    store.clear();
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('waits for the changes to be saved, even if they fail', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let saved = false;
    backend.set.mockImplementationOnce(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      saved = true;
    });
    backend.delete.mockRejectedValueOnce(new Error('failed'));

    store.set('connection.host', 'other');
    store.delete('connection.host');
    await store.settled();
    expect(saved).toBe(true);
  });
});
