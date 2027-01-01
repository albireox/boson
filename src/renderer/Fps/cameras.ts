/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: cameras.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getBoolean, getNumber, getString } from 'renderer/keywords';
import { getLimitTone, isProblem, type Tone } from 'renderer/components/tones';

/** Each camera sends its status every two minutes. See `actor.py` in flicamera. */
export const MAX_STATUS_AGE = 5 * 60 * 1000;

/** The state of a camera controlled by fliswarm: the GFAs and the FVC. */
export interface Camera {
  tone: Tone;
  /** What happens, in a few words. */
  text: string;
  /** The most important value, or why there is not one. It has to fit in the diagram. */
  summary: string;
  ccdTemperature?: number;
  baseTemperature?: number;
  /** If the temperature of the base has reached the limits, if there are any. */
  baseTone: Tone;
  /** In percent. */
  coolerPower?: number;
  /** Whether the camera and its computer have power. */
  power?: boolean;
  computerPower?: boolean;
  /** UNIX time, in milliseconds, of the last status. */
  date?: number;
}

/** The last values of the keywords of fliswarm for each camera. */
export interface CameraKeywords {
  statuses: readonly Keyword[];
  exposures: readonly Keyword[];
  nodes: readonly Keyword[];
}

interface CameraOptions {
  power?: boolean;
  computerPower?: boolean;
  /**
   * UNIX time, in milliseconds, when it was last known that the camera or its computer did
   * not have power. A status from before that is not valid, even if it is recent.
   */
  offDate?: number;
  /** Of the temperature of the base. */
  limits?: { warning: number; error: number };
}

function formatTemperature(value: number | undefined) {
  return value === undefined ? 'No data' : `${value.toFixed(1)}°C`;
}

/** The last value of a keyword for a camera, from the name of its computer in fliswarm. */
export function findCamera(list: readonly Keyword[], name: string) {
  return list.find((keyword) => getString(keyword) === name);
}

/**
 * The state of a camera. The values of `fliswarm.status` are the names of the computer and
 * the camera, and those in `_status_internal`, in `camera.py` in flicamera.
 */
export function getCamera(
  name: string,
  keywords: CameraKeywords,
  options: CameraOptions,
  now: number
): Camera {
  const isRecent = (keyword: Keyword | undefined) =>
    keyword !== undefined && now - keyword.date < MAX_STATUS_AGE;

  const status = findCamera(keywords.statuses, name);
  const exposure = findCamera(keywords.exposures, name);
  const node = findCamera(keywords.nodes, name);

  const base = getNumber(status, 17);
  const ccd = getNumber(status, 16);
  const { limits, power, computerPower, offDate = -Infinity } = options;
  const tone = getLimitTone(
    base,
    limits ?? { warning: Infinity, error: Infinity }
  );
  const isHot = isProblem(tone);

  const camera = {
    summary: formatTemperature(isHot ? base : ccd),
    ccdTemperature: ccd,
    baseTemperature: base,
    baseTone: tone,
    coolerPower: getNumber(status, 19),
    power,
    computerPower,
    date: status?.date,
  };

  if (!status || !isRecent(status) || status.date <= offDate) {
    camera.summary = 'No data';
    if (camera.power === false) {
      return { ...camera, tone: 'off', text: 'Power off', summary: 'Off' };
    }
    if (camera.computerPower === false) {
      return { ...camera, tone: 'off', text: 'NUC off', summary: 'Off' };
    }
    if (getBoolean(node, 3) === false || getBoolean(node, 4) === false) {
      return { ...camera, tone: 'error', text: 'NUC not responding' };
    }
    return status
      ? { ...camera, tone: 'warning', text: 'Not responding' }
      : { ...camera, tone: 'unknown', text: 'Unknown' };
  }

  if (isHot) return { ...camera, tone, text: 'Too hot' };
  const state = getString(exposure, 2);
  if (state === 'failed') return { ...camera, tone: 'error', text: 'Failed' };
  if (isRecent(exposure) && state === 'integrating') {
    return { ...camera, tone: 'info', text: 'Exposing' };
  }
  if (isRecent(exposure) && state === 'reading') {
    return { ...camera, tone: 'reading', text: 'Reading' };
  }
  return { ...camera, tone: 'success', text: 'Ready' };
}
