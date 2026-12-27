/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: commands.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// From the `APOGEE Short Dark` script of STUIAdditions.

/** In seconds, between commands. */
const PAUSE = 2;

/** Takes a short dark with the shutter of the calibration box open and its lamps off. */
export function getDarkCommands(observatory: string) {
  const commands = [
    'apogeecal allOff',
    // There is no cold shutter at LCO.
    ...(observatory === 'LCO' ? [] : ['apogee shutter close']),
    'apogeecal shutterOpen',
    'apogee expose nreads=3; object=Dark',
    'apogeecal shutterClose',
    'apogeecal allOff',
  ];
  return commands.flatMap((command, index) =>
    index === 0 ? [command] : [`wait ${PAUSE}`, command]
  );
}

export const CLEANUP_COMMANDS = ['apogeecal shutterClose', 'apogeecal allOff'];
