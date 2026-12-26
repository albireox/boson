/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: format.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

/** The UTC time of a UNIX time in milliseconds, with the date if it is not today. */
export function formatTime(date: number | undefined, now = Date.now()) {
  if (date === undefined) return undefined;
  const [day, time] = new Date(date).toISOString().split('T');
  const isToday = new Date(now).toISOString().startsWith(day);
  return `${isToday ? '' : `${day} `}${time.slice(0, 8)} UTC`;
}
