/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: gfaTemperature.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The command to set the temperature of the GFAs. See `talk` in `commands.py`, in fliswarm,
// and `actor/commands/temperature.py`, in basecam.

import { isValidNumber } from 'renderer/Collimate/commands';

/** The one that the cameras set when they connect. See `flicamera.yaml` in flicamera. */
export const DEFAULT_TEMPERATURE = '-10';

/** Those that the cameras accept, in °C. See `set_temperature` in `lib.py`, in flicamera. */
export const TEMPERATURE_LIMITS = { min: -55, max: 45 };

/** Sets the temperature of all the GFAs, or `undefined` if it is not valid. */
export function getTemperatureCommand(temperature: string) {
  const text = temperature.trim();
  const { min, max } = TEMPERATURE_LIMITS;
  if (!isValidNumber(text) || Number(text) < min || Number(text) > max) {
    return undefined;
  }
  // Without the category it would also change the FVC.
  return `fliswarm talk -c gfa temperature ${text}`;
}
