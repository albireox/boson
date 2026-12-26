/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: isExposing.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getString, getStrings } from 'renderer/keywords';

export interface CameraStates {
  /** `boss.exposureState`. Only at APO. */
  boss: Keyword | undefined;
  /** `yao.sp2_status_names`, with a value for each state. Only at LCO. */
  yao: Keyword | undefined;
  /** `apogee.exposureState`. */
  apogee: Keyword | undefined;
}

export interface IsExposingOptions {
  camera?: 'both' | 'apogee' | 'boss';
  /** Do not count the readout as part of the exposure. */
  readingOk?: boolean;
}

function isBossExposing(state: string | undefined, readingOk: boolean) {
  if (!state || state === 'idle' || state === 'aborted') return false;
  return !(readingOk && (state === 'reading' || state === 'prereading'));
}

function isYaoExposing(state: string, readingOk: boolean) {
  if (!state) return false;
  if (state.includes('idle') && !state.includes('readout_pending')) {
    return false;
  }
  return !(readingOk && state.includes('reading'));
}

/** Whether a spectrograph is exposing. If its state is not known, it is not. */
export default function isExposing(
  states: CameraStates,
  observatory: string,
  options: IsExposingOptions = {}
) {
  const { camera = 'both', readingOk = true } = options;
  const getState = (keyword: Keyword | undefined) =>
    getString(keyword)?.toLowerCase();

  const boss =
    observatory === 'LCO'
      ? isYaoExposing(getStrings(states.yao).join(' ').toLowerCase(), readingOk)
      : isBossExposing(getState(states.boss), readingOk);
  const apogee = ['exposing', 'stopping'].includes(
    getState(states.apogee) ?? ''
  );

  if (camera === 'boss') return boss;
  if (camera === 'apogee') return apogee;
  return boss || apogee;
}
