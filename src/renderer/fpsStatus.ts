/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: fpsStatus.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The state of the FPS, from the keywords of jaeger.

import type { Keyword } from './api';
import { getBoolean, getNumber, getString, type WithValues } from './keywords';

export type FpsState = 'locked' | 'moving' | 'folded' | 'configured';

/** The bits of `jaeger.fps_status`. See `FPSStatus` in `maskbits.py`, in jaeger. */
const MOVING = 0x02;
const TEMPERATURE_COLD = 0x20;
const TEMPERATURE_VERY_COLD = 0x40;

/** The status is a bit mask, sent as `0x...`. */
function hasBit(status: Keyword | undefined, bit: number) {
  return (Number(getString(status)) & bit) > 0;
}

export function isFpsMoving(status: Keyword | undefined) {
  return hasBit(status, MOVING);
}

export function getFpsState(
  status: Keyword | undefined,
  folded: Keyword | undefined,
  locked: Keyword | undefined
): FpsState | undefined {
  if (!status && !folded && !locked) return undefined;

  if (getBoolean(locked)) return 'locked';
  if (isFpsMoving(status)) return 'moving';
  return (getBoolean(folded) ?? true) ? 'folded' : 'configured';
}

/** The positioners move more slowly, or with more current, when it is cold. */
export function getFpsCold(status: Keyword | undefined) {
  if (hasBit(status, TEMPERATURE_VERY_COLD)) return 'Very cold';
  return hasBit(status, TEMPERATURE_COLD) ? 'Cold' : undefined;
}

/**
 * The configuration in `jaeger.configuration_loaded`. Without one, or if it is not in the
 * database, jaeger sends -999 or nothing.
 */
export function getConfigurationId(loaded: WithValues | undefined) {
  const id = getNumber(loaded);
  return id !== undefined && id > 0 ? id : undefined;
}

/** For a configuration that does not have a design or a field. */
export const NOT_APPLICABLE = 'N/A';

const LOADED_INDICES = { configuration: 0, design: 1, field: 2 };

/**
 * One of the IDs in `jaeger.configuration_loaded`, as text. It is `N/A` if the
 * configuration does not have it, for which jaeger sends -999 or nothing: those that are
 * random or created from positions do not have a design. `?` if it was not received.
 */
export function formatLoadedId(
  loaded: WithValues | undefined,
  name: keyof typeof LOADED_INDICES
) {
  const index = LOADED_INDICES[name];
  if (!loaded || loaded.values.length <= index) return '?';
  const id = getNumber(loaded, index);
  return id !== undefined && id >= 0 ? `${id}` : NOT_APPLICABLE;
}
