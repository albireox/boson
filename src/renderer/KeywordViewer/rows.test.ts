/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: rows.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  applyChanges,
  formatValue,
  formatValues,
  getDate,
  getVisibleRows,
  type Order,
  type Rows,
  selectColumn,
} from './rows';

const keyword = (name: string, date = 0, isCopy = false): Keyword => ({
  id: 1,
  date,
  isCopy,
  name,
  values: [],
  commander: null,
  code: 'i',
});

const add = (rows: Rows, keywords: Keyword[], isReset = false) =>
  applyChanges(rows, { lastId: 1, isReset, keywords });

const BY_ACTOR: Order = { column: 'actor', isDescending: false };

const getNames = (rows: Rows, search = '', order = BY_ACTOR) =>
  getVisibleRows(rows, search, order).map((row) => row.keyword.name);

describe('applyChanges', () => {
  it('replaces the values', () => {
    const first = add(new Map(), [keyword('tcc.AxePos', 1), keyword('hal.a')]);
    const second = add(first, [keyword('tcc.AxePos', 2)]);
    expect(second.size).toBe(2);
    expect(second.get('tcc.AxePos')).toMatchObject({
      actor: 'tcc',
      name: 'AxePos',
      keyword: { date: 2 },
    });
    // It is not rendered again.
    expect(second.get('hal.a')).toBe(first.get('hal.a'));
  });

  it('is the same object without changes', () => {
    const rows = add(new Map(), [keyword('hal.a')]);
    expect(add(rows, [])).toBe(rows);
  });

  it('forgets the values of other server', () => {
    const rows = add(new Map(), [keyword('hal.a')]);
    expect(add(rows, [], true).size).toBe(0);
    expect(getNames(add(rows, [keyword('tcc.b')], true))).toEqual(['tcc.b']);
  });
});

describe('getVisibleRows', () => {
  const rows = add(new Map(), [
    keyword('tcc.AxePos', 30),
    keyword('hal.stages', 10),
    keyword('tcc.altStat', 20),
    keyword('jaeger.folded', 40, true),
  ]);

  it('sorts them', () => {
    const byActor = [
      'hal.stages',
      'jaeger.folded',
      'tcc.altStat',
      'tcc.AxePos',
    ];
    expect(getNames(rows)).toEqual(byActor);
    expect(getNames(rows, '', { column: 'actor', isDescending: true })).toEqual(
      ['tcc.altStat', 'tcc.AxePos', 'jaeger.folded', 'hal.stages']
    );
    expect(getNames(rows, '', { column: 'name', isDescending: false })).toEqual(
      ['tcc.altStat', 'tcc.AxePos', 'jaeger.folded', 'hal.stages']
    );
    // It is not known when the copies were sent.
    expect(getNames(rows, '', { column: 'date', isDescending: true })).toEqual([
      'tcc.AxePos',
      'tcc.altStat',
      'hal.stages',
      'jaeger.folded',
    ]);
  });

  it('searches all the words', () => {
    expect(getNames(rows, 'TCC')).toEqual(['tcc.altStat', 'tcc.AxePos']);
    expect(getNames(rows, ' pos tcc ')).toEqual(['tcc.AxePos']);
    expect(getNames(rows, 'tcc.alt')).toEqual(['tcc.altStat']);
    expect(getNames(rows, 'tcc stages')).toEqual([]);
  });
});

describe('columns', () => {
  it('changes the order', () => {
    const byDate = selectColumn(BY_ACTOR, 'date');
    expect(byDate).toEqual({ column: 'date', isDescending: true });
    expect(selectColumn(byDate, 'date').isDescending).toBe(false);
    expect(selectColumn(byDate, 'name').isDescending).toBe(false);
  });

  it.each([
    ['text', 'text'],
    [1.5, '1.5'],
    [false, 'false'],
    [null, '?'],
    [{ a: [1] }, '{"a":[1]}'],
  ])('formats %o', (value, expected) => {
    expect(formatValue(value)).toBe(expected);
  });

  it('copies all the values', () => {
    const values = ['a b', 1.5, null];
    expect(formatValues({ ...keyword('a.b'), values })).toBe('a b, 1.5, ?');
  });

  it('does not have the date of the copies', () => {
    expect(getDate(keyword('a.b', 5))).toBe(5);
    expect(getDate(keyword('a.b', 5, true))).toBeUndefined();
  });
});
