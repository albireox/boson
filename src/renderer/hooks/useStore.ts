/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: useStore.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { store } from 'renderer/api';

/** The value of a key in the configuration, and a function to change it. */
export default function useStore<T>(key: string): [T, (newValue: T) => void] {
  const value = React.useSyncExternalStore(store.subscribe, () =>
    store.get<T>(key)
  );
  const setValue = React.useCallback(
    (newValue: T) => store.set(key, newValue),
    [key]
  );

  return [value, setValue];
}
