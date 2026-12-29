/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: events.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { CATEGORIES, type Category, type NightEvent } from './EventTracker';

/** The events of a category that have all the words, in any order. */
export function filterEvents(
  events: readonly NightEvent[],
  category: Category | 'all',
  search: string
) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return events.filter((event) => {
    if (category !== 'all' && event.category !== category) return false;
    const text =
      `${CATEGORIES[event.category]} ${event.text} ${event.detail}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** The colour of an event, if any. The warnings and errors always have one. */
export function getEventColor(
  { severity, highlight }: Pick<NightEvent, 'severity' | 'highlight'>,
  highlightEvents: boolean
) {
  if (severity !== 'normal') return severity;
  return highlightEvents ? highlight : undefined;
}

/** The time in UTC. */
export function formatTime(date: number) {
  return new Date(date).toISOString().slice(11, 19);
}

/** One event per line, oldest first, to paste them in the night log. */
export function formatEvents(events: readonly NightEvent[]) {
  return events
    .toReversed()
    .map(({ date, category, text, detail }) => {
      const time = new Date(date).toISOString().slice(0, 19).replace('T', ' ');
      return `${time}  ${CATEGORIES[category]}: ${text}${detail && ` (${detail})`}`;
    })
    .join('\n');
}
