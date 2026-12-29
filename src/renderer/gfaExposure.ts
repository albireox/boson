/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: gfaExposure.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The progress of the exposures of the guide cameras.

import type { Keyword } from 'renderer/api';
import { getNumber, getString } from 'renderer/keywords';

type Phase = 'integrating' | 'reading' | 'done';

export interface GfaExposure {
  /** What each camera is doing, for those that have sent something. */
  cameras: Record<string, Phase>;
  /** When the current image started, as a UNIX time in milliseconds. */
  start: number;
  /** The exposure time of each image, in seconds. */
  exposureTime: number;
  /** The current image of the stack, from one, and how many it has. */
  image: number;
  count: number;
}

export const NO_EXPOSURE: GfaExposure = {
  cameras: {},
  start: 0,
  exposureTime: 0,
  image: 1,
  count: 1,
};

/** The cameras start and finish at slightly different times, so the last one decides. */
function getPhase({ cameras }: GfaExposure): Phase {
  const phases = Object.values(cameras);
  if (phases.includes('integrating')) return 'integrating';
  return phases.includes('reading') ? 'reading' : 'done';
}

/**
 * Updates the exposure with `fliswarm.exposure_state`, which has the camera, its name,
 * the state, the type of image, the exposure time, the remaining time, and the current
 * and total number of images in the stack. Each camera sends its own. See
 * `report_exposure_state` in basecam.
 */
export function updateExposure(
  current: GfaExposure,
  keyword: Keyword
): GfaExposure {
  const camera = getString(keyword, 1);
  // It is not known when the copies were sent, or if the exposure has already finished.
  if (!camera?.startsWith('gfa') || keyword.isCopy) return current;

  const setPhase = (phase: Phase) =>
    current.cameras[camera] === phase
      ? current
      : { ...current, cameras: { ...current.cameras, [camera]: phase } };

  switch (getString(keyword, 2)) {
    case 'integrating': {
      const image = getNumber(keyword, 6) || 1;
      const previous = current.cameras[camera];
      const isSameImage =
        getPhase(current) !== 'done' &&
        image === current.image &&
        (previous === undefined || previous === 'integrating');
      if (isSameImage) return setPhase('integrating');
      return {
        cameras: { [camera]: 'integrating' },
        start: keyword.date,
        exposureTime: getNumber(keyword, 4) ?? 0,
        image,
        count: Math.max(image, getNumber(keyword, 7) ?? 1),
      };
    }
    case 'reading':
      return setPhase('reading');
    // If a camera fails none of them is reported as idle.
    case 'done':
    case 'failed':
    case 'idle':
      return setPhase('done');
    default:
      return current;
  }
}

/**
 * Whether any of the guide cameras is exposing or reading. `last` is the last value of
 * `fliswarm.exposure_state`, which is all that is known if it is a copy.
 */
export function areCamerasBusy(
  exposure: GfaExposure,
  last: Keyword | undefined
) {
  if (getPhase(exposure) !== 'done') return true;
  return (
    last?.isCopy === true &&
    getString(last, 1)?.startsWith('gfa') === true &&
    ['integrating', 'reading'].includes(getString(last, 2) ?? '')
  );
}

export interface GfaProgress {
  isReading: boolean;
  /** From 0 to 100, without the readout, since its duration is not known. */
  percent: number;
  /** The time left, which includes the rest of the stack. */
  label: string;
}

/** The progress at a given time, in milliseconds. Null if there is no exposure. */
export function getGfaProgress(
  exposure: GfaExposure,
  now: number
): GfaProgress | null {
  const phase = getPhase(exposure);
  if (phase === 'done') return null;

  const { start, exposureTime, image, count } = exposure;
  const isReading = phase === 'reading';
  const elapsed = isReading
    ? exposureTime
    : Math.min(exposureTime, Math.max(0, (now - start) / 1000));
  const fraction = exposureTime > 0 ? elapsed / exposureTime : 1;
  const remaining = exposureTime * (count - image + 1) - elapsed;

  return {
    isReading,
    percent: ((image - 1 + fraction) / count) * 100,
    label: isReading ? 'Reading' : `${Math.ceil(remaining)} s`,
  };
}
