/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: power.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The commands to power the FPS on and off. See `actor/commands/power.py` in jaeger.

import type { Keyword } from 'renderer/api';
import { isFpsMoving } from 'renderer/fpsStatus';
import { getBoolean } from 'renderer/keywords';
import type { Keywords } from './ieb';
import { SEXTANTS } from './layout';

export type PowerMode = 'on' | 'off';

export interface PowerAction {
  mode: PowerMode;
  /** Whether to include the GFAs. */
  gfas: boolean;
}

export function getPowerCommand({ mode, gfas }: PowerAction) {
  if (mode === 'on') return `jaeger power on${gfas ? ' --gfas' : ''}`;
  if (gfas) return 'jaeger power off';
  // Without a list of devices it always powers off the GFAs.
  return `jaeger power off ${SEXTANTS.map((sextant) => `PS${sextant}`).join(' ')}`;
}

/** What the command does, for the user to confirm it. */
export function getPowerDescription({ mode, gfas }: PowerAction) {
  if (mode === 'on') {
    return gfas
      ? 'This powers on the robots, the CAN modules, the NUCs, and the GFAs, and then initialises the robots.'
      : 'This powers on the robots, the CAN modules, and the NUCs, and then initialises the robots. The GFAs do not change.';
  }
  return gfas
    ? 'This powers off the robots and the GFAs. The CAN modules and the NUCs do not change.'
    : 'This powers off only the robots. The GFAs, the CAN modules, and the NUCs do not change.';
}

export const POWER_WARNING_KEYWORDS = ['jaeger.fps_status', 'jaeger.folded'];

/**
 * Why it may not be a good moment to change the power. `isCurrent` tells whether the value
 * of a keyword is reliable.
 */
export function getPowerWarning(
  mode: PowerMode,
  keywords: Keywords,
  isCurrent: (keyword: Keyword | undefined) => boolean
) {
  const { 'jaeger.fps_status': status, 'jaeger.folded': folded } = keywords;
  if (isFpsMoving(status)) {
    // Powering on also initialises the robots, which stops them.
    return mode === 'on'
      ? 'The FPS is moving. This will stop the robots.'
      : 'The FPS is moving. The robots will lose power in the middle of the move.';
  }
  if (!isCurrent(status)) {
    return 'The state of the FPS is not known, so it may be moving.';
  }
  if (mode === 'off' && getBoolean(folded) === false) {
    return 'The FPS is not folded.';
  }
  return undefined;
}
