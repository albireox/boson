/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useHistory.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { addItem, type HistoryItem, parseHistory } from './history';

/** The values used before, from the last one, and a function to add one. */
export default function useHistory<T extends object>(key: string, defaults: T) {
  const [items, setItems] = React.useState<HistoryItem<T>[]>(() =>
    parseHistory(localStorage.getItem(key), defaults)
  );

  const add = (item: HistoryItem<T>) => {
    const newItems = addItem(items, item);
    setItems(newItems);
    localStorage.setItem(key, JSON.stringify(newItems));
  };

  return [items, add] as const;
}
