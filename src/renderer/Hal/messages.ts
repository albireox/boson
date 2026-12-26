/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: messages.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';

/**
 * The UTC time at which a keyword was received, with the date if it was not today. `null` if
 * it is not known, because it was sent before boson connected.
 */
export function formatReceived(
  keyword: Pick<Keyword, 'date' | 'isCopy'> | undefined,
  now: number
) {
  if (!keyword || keyword.isCopy) return null;
  const [day, time] = new Date(keyword.date).toISOString().split('T');
  const isToday = new Date(now).toISOString().startsWith(day);
  return `${isToday ? '' : `${day} `}${time.slice(0, 8)} UTC`;
}
