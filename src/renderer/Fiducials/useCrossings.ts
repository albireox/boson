/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useCrossings.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import {
  useConnectionStatus,
  useKeywordHistory,
  useKeywords,
} from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';
import { AXES, type AxisId, type Crossing, getCrossings } from './crossings';

function useAxisCrossings(id: AxisId): Crossing[] {
  const crossed = useKeywordHistory(`mcp.${id}FiducialCrossing`);
  const bad = useKeywordHistory(`mcp.${id}BadFiducial`);
  const msOn = useKeywordHistory(`mcp.${id}MsOn`);
  const { 'mcp.msOnMaxCorrection': limits } = useKeywords([
    'mcp.msOnMaxCorrection',
  ]);
  const limit = getNumber(
    limits,
    AXES.findIndex((axis) => axis.id === id)
  );
  const connectedAt = useConnectionStatus()?.connectedAt ?? null;

  return React.useMemo(
    () => getCrossings(id, crossed, bad, msOn, { limit, connectedAt }),
    [id, crossed, bad, msOn, limit, connectedAt]
  );
}

/** All the crossings of each axis that the back-end keeps, oldest first. */
export default function useCrossings(): Record<AxisId, Crossing[]> {
  const az = useAxisCrossings('az');
  const alt = useAxisCrossings('alt');
  const rot = useAxisCrossings('rot');
  return React.useMemo(() => ({ az, alt, rot }), [az, alt, rot]);
}
