/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: bossIcc.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The exposures of the BOSS spectrograph at APO, which is controlled by the `boss` actor
// (`Commands/ExposureCmd.py`, in bossICC).

import type { Keyword } from 'renderer/api';
import { getString } from 'renderer/keywords';
import type { Exposure, Flavour } from './expose';

const FLAVOUR_NAMES: Record<Flavour, string> = {
  object: 'science',
  arc: 'arc',
  flat: 'flat',
  bias: 'bias',
};

/** The actor only takes one exposure with each command, so it ignores the count. */
export function getExposeCommand({ flavour, time }: Exposure) {
  const seconds = time === undefined ? '' : ` itime=${time}`;
  return `boss exposure ${FLAVOUR_NAMES[flavour]}${seconds}`;
}

/**
 * Stops the exposure, as HAL does. After the first one the exposure can still be read, and
 * the actor does not expose again until it is cleared.
 */
export const ABORT_COMMANDS = [
  'boss exposure abort',
  'boss clearExposure',
] as const;

const PROBLEMS: Record<string, string> = {
  ABORTED:
    'The last exposure was aborted, but not cleared. To discard it send boss clearExposure',
  LEGIBLE: 'The last exposure has not been read',
};

function getState(keyword: Keyword | undefined) {
  return getString(keyword)?.toUpperCase();
}

/** Why it is not possible to expose, from the current `boss.exposureState`. */
export function getExposeProblem(keyword: Keyword | undefined) {
  const state = getState(keyword);
  if (!state) {
    return 'The state of the cameras is not known. Send boss status to update it';
  }
  if (state === 'IDLE') return undefined;
  return PROBLEMS[state] ?? `The cameras are not idle: ${state.toLowerCase()}`;
}

/**
 * Whether the exposure can be stopped. Not while flushing: the actor only checks that it
 * was aborted when the flush ends, and since it has been cleared by then it would open the
 * shutter. During the readout the image would be lost.
 */
export function canAbort(keyword: Keyword | undefined) {
  return ['INTEGRATING', 'PAUSED'].includes(getState(keyword) ?? '');
}
