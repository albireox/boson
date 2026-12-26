/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: rows.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The rows of the table with all the keywords.

import type { Keyword, KeywordChanges } from 'renderer/api';

export interface Row {
  keyword: Keyword;
  actor: string;
  name: string;
}

export type Column = 'actor' | 'name' | 'date';

export interface Order {
  column: Column;
  isDescending: boolean;
}

export type Rows = ReadonlyMap<string, Row>;

/** Adds the changes. Returns the same object if there are none. */
export function applyChanges(rows: Rows, changes: KeywordChanges): Rows {
  const { isReset, keywords } = changes;
  if (keywords.length === 0 && !(isReset && rows.size > 0)) return rows;

  const newRows = new Map(isReset ? [] : rows);
  for (const keyword of keywords) {
    const [actor, ...rest] = keyword.name.split('.');
    newRows.set(keyword.name, { keyword, actor, name: rest.join('.') });
  }
  return newRows;
}

/** When the actor sent the value, or `undefined` if it was before boson connected. */
export function getDate({ date, isCopy }: Keyword) {
  return isCopy ? undefined : date;
}

const compareText = (a: string, b: string) =>
  a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true });

function compare(a: Row, b: Row, column: Column) {
  if (column === 'date') {
    return (getDate(a.keyword) ?? 0) - (getDate(b.keyword) ?? 0);
  }
  return compareText(a[column], b[column]);
}

/** The keywords whose name, `<actor>.<keyword>`, has all the words in the text. */
export function getVisibleRows(rows: Rows, search: string, order: Order) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const sign = order.isDescending ? -1 : 1;
  return [...rows.values()]
    .filter(({ keyword }) => {
      const name = keyword.name.toLowerCase();
      return words.every((word) => name.includes(word));
    })
    .sort(
      (a, b) =>
        sign * compare(a, b, order.column) ||
        compareText(a.actor, b.actor) ||
        compareText(a.name, b.name)
    );
}

/** Changes the order after selecting a column. The dates start with the last one. */
export function selectColumn(order: Order, column: Column): Order {
  return {
    column,
    isDescending:
      order.column === column ? !order.isDescending : column === 'date',
  };
}

/** A value as it was sent, or `?` if the actor does not know it. */
export function formatValue(value: unknown) {
  if (value === null || value === undefined) return '?';
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/** All the values, separated by commas, to copy them. */
export function formatValues({ values }: Keyword) {
  return values.map(formatValue).join(', ');
}
