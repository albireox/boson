/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: elapsed.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

const DAY = 24 * 3600 * 1000;

/** Formats a duration in milliseconds, for example `2 days 03:04:05`. */
export function formatElapsedTime(elapsed: number) {
  const positive = Math.max(elapsed, 0);
  const days = Math.floor(positive / DAY);
  const time = new Date(positive % DAY).toISOString().slice(11, 19);

  if (days === 0) return time;
  return `${days} ${days === 1 ? 'day' : 'days'} ${time}`;
}
