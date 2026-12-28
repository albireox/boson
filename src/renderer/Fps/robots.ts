/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: robots.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The commands to unlock and move all the robots. See `actor/commands/positioner.py` and
// `actor/commands/unwind.py` in jaeger.

import type { Keyword } from 'renderer/api';
import { isFpsMoving } from 'renderer/fpsStatus';
import { getBoolean } from 'renderer/keywords';
import type { Keywords } from './ieb';

export type RobotAction = 'unlock' | 'unwind' | 'explode';

/** How much the robots move to separate from each other, in degrees. */
const EXPLODE_DEGREES = 5;

/** Stops the robots. It does not unlock them. */
export const STOP_COMMAND = 'jaeger stop';

export const ROBOT_KEYWORDS = ['jaeger.fps_status', 'jaeger.locked'];

export function getRobotCommand(action: RobotAction) {
  return action === 'explode'
    ? `jaeger explode ${EXPLODE_DEGREES}`
    : `jaeger ${action}`;
}

/** What the command does, for the user to confirm it. */
export function getRobotDescription(action: RobotAction) {
  switch (action) {
    case 'unlock':
      return 'This clears the collisions and unlocks the FPS, so that the robots can move again. It fails if any of them is still collided.';
    case 'unwind':
      return 'This moves all the robots to the folded position.';
    case 'explode':
      return `This moves all the robots by ${EXPLODE_DEGREES}° to separate them from each other.`;
  }
}

type IsCurrent = (keyword: Keyword | undefined) => boolean;

/** Why the command cannot be sent. Only depends on the values that are reliable. */
export function getBlockedReason(
  action: RobotAction,
  keywords: Keywords,
  isCurrent: IsCurrent
) {
  const { 'jaeger.fps_status': status, 'jaeger.locked': locked } = keywords;
  if (isCurrent(locked) && getBoolean(locked)) {
    // The robots stop when the FPS is locked, even if the status has not changed yet.
    return action === 'unlock'
      ? undefined
      : 'The FPS is locked. Unlock it first.';
  }
  // Unlocking also stops the robots.
  return isCurrent(status) && isFpsMoving(status)
    ? 'The FPS is moving.'
    : undefined;
}

/** What the user has to know before confirming the command. */
export function getRobotWarning(
  action: RobotAction,
  keywords: Keywords,
  isCurrent: IsCurrent
) {
  const blockedReason = getBlockedReason(action, keywords, isCurrent);
  if (blockedReason) return blockedReason;

  const { 'jaeger.fps_status': status, 'jaeger.locked': locked } = keywords;
  if (action === 'unlock' && isCurrent(locked)) {
    return getBoolean(locked) ? undefined : 'The FPS is not locked.';
  }
  return isCurrent(status)
    ? undefined
    : 'The state of the FPS is not known, so it may be moving.';
}
