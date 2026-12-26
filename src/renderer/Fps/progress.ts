/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: progress.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { isFpsMoving } from 'renderer/fpsStatus';
import { getNumber } from 'renderer/keywords';

/**
 * How much later than expected a trajectory can end, in seconds. jaeger fails it after
 * three. See `Trajectory.start` in `commands/trajectory.py`, in jaeger.
 */
const MAX_DELAY = 5;

/**
 * The time left in the current trajectory, in seconds, and how much of it is done. It is
 * `undefined` if the FPS is not moving or the time is not known, since not all the
 * movements are trajectories.
 */
export function getProgress(
  keywords: {
    /** `jaeger.fps_status`, only if it is current. */
    status?: Keyword;
    /** `jaeger.move_time`, which is sent just before starting a trajectory. */
    move?: Keyword;
    /** `jaeger.trajectory_dump_file`, which is sent when it ends or fails. */
    file?: Keyword;
  },
  now: number
) {
  const { status, move, file } = keywords;
  const duration = getNumber(move);
  // It is not known when a copy was sent.
  if (!isFpsMoving(status) || !move || move.isCopy || !duration) {
    return undefined;
  }
  const hasEnded = file && !file.isCopy && file.date >= move.date;
  const elapsed = Math.max(0, now - move.date) / 1000;
  if (hasEnded || elapsed > duration + MAX_DELAY) return undefined;
  return {
    left: Math.ceil(Math.max(0, duration - elapsed)),
    percent: Math.min(100, (elapsed / duration) * 100),
  };
}
