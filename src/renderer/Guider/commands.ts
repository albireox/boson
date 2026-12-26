/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: commands.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The commands of the guider window.

export const STOP_COMMAND = 'cherno stop';

/** Starts guiding. The exposure time is in seconds, as the user wrote it. */
export function getGuideCommand(exposureTime: string) {
  return `cherno guide -t ${exposureTime.trim()}`;
}

/** Takes a single exposure with all the guide cameras. */
export function getExposeCommand(exposureTime: string) {
  return `fliswarm talk -c gfa expose ${exposureTime.trim()}`;
}

/** Sets the axes that the guider corrects. The others are disabled. */
export function getAxesCommand(axes: readonly string[]) {
  return ['cherno set axes', ...axes].join(' ');
}
