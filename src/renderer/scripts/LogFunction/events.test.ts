/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: events.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import type { NightEvent } from './EventTracker';
import { filterEvents, formatEvents, getEventColor } from './events';

const EVENTS: NightEvent[] = [
  {
    id: 2,
    date: Date.UTC(2026, 11, 24, 3, 4, 5),
    category: 'boss',
    text: 'Exposure started',
    detail: '900 s',
    severity: 'normal',
  },
  {
    id: 1,
    date: Date.UTC(2026, 11, 24, 3, 0, 0),
    category: 'field',
    text: 'FPS folded',
    detail: '',
    severity: 'normal',
  },
];

it('filters the events', () => {
  const getIds = (...args: [Parameters<typeof filterEvents>[1], string]) =>
    filterEvents(EVENTS, ...args).map(({ id }) => id);
  expect(getIds('all', '')).toEqual([2, 1]);
  expect(getIds('field', '')).toEqual([1]);
  expect(getIds('all', ' started BOSS ')).toEqual([2]);
  expect(getIds('field', 'boss')).toEqual([]);
});

it('always highlights the warnings and errors', () => {
  const started = { severity: 'normal', highlight: 'info' } as const;
  expect(getEventColor(started, true)).toBe('info');
  expect(getEventColor(started, false)).toBeUndefined();
  expect(getEventColor({ severity: 'normal' }, true)).toBeUndefined();
  for (const isEnabled of [true, false]) {
    const warning = { severity: 'warning', highlight: 'info' } as const;
    expect(getEventColor(warning, isEnabled)).toBe('warning');
    expect(getEventColor({ severity: 'error' }, isEnabled)).toBe('error');
  }
});

it('formats them as text', () => {
  expect(formatEvents(EVENTS)).toBe(
    '2026-12-24 03:00:00  Field: FPS folded\n' +
      '2026-12-24 03:04:05  BOSS: Exposure started (900 s)'
  );
});
