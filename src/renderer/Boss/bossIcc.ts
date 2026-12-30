/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: bossIcc.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The exposures of the BOSS spectrograph at APO, which is controlled by the `boss` actor
// (`Commands/ExposureCmd.py`, in bossICC). Version 7 changed the syntax of the commands
// (`actor/commands/exposure.py`, and `docs/legacy.md` for the differences).

import type { Keyword } from 'renderer/api';
import { getString } from 'renderer/keywords';
import { isVersionAtLeast } from 'renderer/version';
import type { Exposure, Flavour } from './expose';

const FLAVOUR_NAMES: Record<Flavour, string> = {
  object: 'science',
  arc: 'arc',
  flat: 'flat',
  dark: 'dark',
  bias: 'bias',
};

/** The first version with POSIX-style commands and options. Includes its pre-releases. */
const POSIX_VERSION = '7.0.0';

/**
 * Whether to use the syntax of version 7. Not if the version is not known, since version 7
 * still accepts the previous one, but version 6 does not accept the new one.
 */
function isPosix(version: string | undefined) {
  return isVersionAtLeast(version, POSIX_VERSION);
}

/** The actor only takes one exposure with each command, so it ignores the count. */
export function getExposeCommand(
  { flavour, time }: Exposure,
  version: string | undefined
) {
  const option = isPosix(version) ? '--itime ' : 'itime=';
  const seconds = time === undefined ? '' : ` ${option}${time}`;
  return `boss exposure ${FLAVOUR_NAMES[flavour]}${seconds}`;
}

/** Sends a command to the controller of the cameras. The actor replies with its output. */
export function getRawCommand(raw: string, version: string | undefined) {
  return isPosix(version)
    ? `boss sp1cam --raw "${raw}"`
    : `boss sp1cam raw=${raw}`;
}

function getClearCommand(version: string | undefined) {
  return isPosix(version) ? 'boss clear-exposure' : 'boss clearExposure';
}

/**
 * Stops the exposure, as HAL does. After the first one the exposure can still be read, and
 * the actor does not expose again until it is cleared.
 */
export function getAbortCommands(version: string | undefined) {
  return ['boss exposure abort', getClearCommand(version)];
}

/** Why it is not possible to expose after an exposure that was aborted. */
function getAbortedProblem(version: string | undefined) {
  const clear = `To discard it send ${getClearCommand(version)}`;
  // Since version 7 it is also the state after a readout that fails.
  return isPosix(version)
    ? `The last exposure was aborted or failed, and its image may be recoverable. ${clear}`
    : `The last exposure was aborted, but not cleared. ${clear}`;
}

function getState(keyword: Keyword | undefined) {
  return getString(keyword)?.toUpperCase();
}

/**
 * What has to be added to `boss.exposureId` to get the number of the files, since the DAQ adds
 * one to the number that the actor gives it. In all the versions (`docs/legacy.md`).
 */
export const FILE_NUMBER_OFFSET = 1;

/** Whether there is an exposure that has not been read yet, or cannot be. */
export function isExposureActive(keyword: Keyword | undefined) {
  const state = getState(keyword);
  return state !== undefined && !['IDLE', 'ABORTED'].includes(state);
}

/** Why it is not possible to expose, from the current `boss.exposureState`. */
export function getExposeProblem(
  keyword: Keyword | undefined,
  version: string | undefined
) {
  const state = getState(keyword);
  if (!state) {
    return 'The state of the cameras is not known. Send boss status to update it';
  }
  if (state === 'IDLE') return undefined;
  if (state === 'ABORTED') return getAbortedProblem(version);
  if (state === 'LEGIBLE') return 'The last exposure has not been read';
  return `The cameras are not idle: ${state.toLowerCase()}`;
}

/**
 * Whether the exposure can be stopped. Not while flushing: the actor only checks that it
 * was aborted when the flush ends, and since it has been cleared by then it would open the
 * shutter. During the readout the image would be lost.
 */
export function canAbort(keyword: Keyword | undefined) {
  return ['INTEGRATING', 'PAUSED'].includes(getState(keyword) ?? '');
}
