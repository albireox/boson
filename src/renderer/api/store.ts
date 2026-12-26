/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: store.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export type Config = Record<string, unknown>;

/** A change to a value. An empty key means all the configuration. */
export interface StoreChange {
  key: string;
  value?: unknown;
}

/** Functions that apply the changes in the backend. */
export interface StoreBackend {
  set: (key: string, value: unknown) => Promise<void>;
  delete: (key: string) => Promise<void>;
  clear: () => Promise<void>;
}

function isObject(value: unknown): value is Config {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getPath(config: unknown, key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        isObject(node) && Object.hasOwn(node, part) ? node[part] : undefined,
      config
    );
}

/** Returns a copy with a different value. If it is undefined the key is removed. */
function setPath(config: unknown, key: string, value: unknown): Config {
  const [first, ...rest] = key.split('.');
  const copy = isObject(config) ? { ...config } : {};
  const newValue =
    rest.length > 0 ? setPath(copy[first], rest.join('.'), value) : value;

  if (newValue === undefined) delete copy[first];
  else copy[first] = newValue;

  return copy;
}

function merge(defaults: unknown, value: unknown): unknown {
  if (!isObject(defaults) || !isObject(value)) return value ?? defaults;

  const merged = { ...defaults };
  for (const [key, item] of Object.entries(value)) {
    merged[key] = merge(defaults[key], item);
  }
  return merged;
}

/**
 * A copy of the configuration in the backend that can be read synchronously. Keys are
 * paths separated by dots. The values are never modified in place.
 */
export class Store {
  private values: Config;

  private readonly defaults: Config;

  private readonly backend: StoreBackend;

  private readonly listeners = new Set<() => void>();

  private pending: Promise<unknown> = Promise.resolve();

  constructor(values: Config, defaults: Config, backend: StoreBackend) {
    this.values = values;
    this.defaults = defaults;
    this.backend = backend;
  }

  get<T>(key: string): T {
    return getPath(this.values, key) as T;
  }

  /** Whether the key is part of the default configuration. */
  hasDefault(key: string): boolean {
    return getPath(this.defaults, key) !== undefined;
  }

  set(key: string, value: unknown) {
    // As in the backend, objects are merged with their defaults.
    const merged = merge(getPath(this.defaults, key), value);
    this.update(setPath(this.values, key, merged));
    this.track(this.backend.set(key, value));
  }

  /** Restores the default value, or removes the key if there is none. */
  delete(key: string) {
    this.update(setPath(this.values, key, getPath(this.defaults, key)));
    this.track(this.backend.delete(key));
  }

  clear() {
    this.update(this.defaults);
    this.track(this.backend.clear());
  }

  /** Applies a change made in another window. */
  applyChange({ key, value }: StoreChange) {
    this.update(
      key === ''
        ? (value as Config)
        : setPath(this.values, key, value ?? undefined)
    );
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Waits until the backend has all the changes made so far. */
  async settled() {
    await this.pending;
  }

  private update(values: Config) {
    this.values = values;
    this.listeners.forEach((listener) => listener());
  }

  private track(change: Promise<void>) {
    const logged = change.catch((error: unknown) =>
      console.error('Failed saving the configuration:', error)
    );
    this.pending = Promise.all([this.pending, logged]);
  }
}
