/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: telescope.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import type { StatusColor } from 'renderer/components';
import { getStrings } from 'renderer/keywords';

/** The state of the telescope, from that of each axis in `tcc.AxisCmdState`. */
export function getTelescopeState(states: Keyword | undefined): {
  text: string;
  color?: StatusColor;
} {
  // Some instruments do not have a rotator.
  const all = getStrings(states).filter(
    (state) => state !== '' && state !== 'NotAvailable'
  );
  if (all.length === 0) return { text: 'Unknown' };
  if (all.includes('Slewing')) return { text: 'Slewing', color: 'warning' };
  if (all.every((state) => state === 'Tracking')) {
    return { text: 'Tracking', color: 'success' };
  }
  const different = [...new Set(all)];
  return different.length === 1
    ? { text: different[0] }
    : { text: different.join(' / '), color: 'warning' };
}
