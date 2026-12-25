/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: gangStatus.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The gang connector of APOGEE, at APO.

import type { Severity } from './components';
import { getNumber, type WithValues } from './keywords';

const GANG_POSITIONS: Record<number, string> = {
  0: 'Unknown',
  1: 'Disconnected',
  2: 'At cartridge',
  4: 'Podium',
  12: 'Podium, dense',
  17: 'Disconnected, FPI',
  18: 'FPS, FPI',
  20: 'Podium, sparse',
  28: 'Podium, dense, FPI',
  36: 'Podium, 1 m',
  52: 'Podium, 1 m, FPI',
};

/** The position of the connector, from `mcp.apogeeGang`. */
export function getGang(keyword: WithValues | undefined): {
  text: string;
  severity: Severity;
} {
  const position = getNumber(keyword);
  if (position === undefined) return { text: 'Unknown', severity: 'normal' };
  const text = GANG_POSITIONS[position];
  return {
    text: text ?? `Unknown (${position})`,
    severity: text && position > 1 && position !== 17 ? 'normal' : 'warning',
  };
}
