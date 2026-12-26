/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: history.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The last slews and offsets, to repeat them. They are kept when the window is closed.

export interface HistoryItem<T> {
  label: string;
  value: T;
}

const MAX_ITEMS = 15;

/** Adds an item at the top. If it was already in the list it only moves it. */
export function addItem<T>(
  items: HistoryItem<T>[],
  item: HistoryItem<T>
): HistoryItem<T>[] {
  return [item, ...items.filter(({ label }) => label !== item.label)].slice(
    0,
    MAX_ITEMS
  );
}

/** Reads the list, which may have been written by another version. */
export function parseHistory<T extends object>(
  text: string | null,
  defaults: T
): HistoryItem<T>[] {
  if (!text) return [];
  let items: unknown;
  try {
    items = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(items)) return [];

  return (items as Partial<HistoryItem<T>>[]).flatMap((item) =>
    typeof item?.label === 'string' &&
    item.value !== null &&
    typeof item.value === 'object'
      ? [{ label: item.label, value: { ...defaults, ...item.value } }]
      : []
  );
}
