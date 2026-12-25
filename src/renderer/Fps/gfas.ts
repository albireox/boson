/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: gfas.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getBoolean, getNumber, getString } from 'renderer/keywords';
import { getLimitTone, isProblem, type Tone } from 'renderer/components/tones';

/** The limits of the alerts of jaeger, in `etc/jaeger_APO.yml` and `jaeger_LCO.yml`. */
const BASE_LIMITS = { warning: 30, error: 35 };

/** Each camera sends its status every two minutes. See `actor.py` in flicamera. */
export const MAX_STATUS_AGE = 5 * 60 * 1000;

export interface Gfa {
  id: number;
  tone: Tone;
  /** What happens, in a few words. */
  text: string;
  /** The most important value, or why there is not one. It has to fit in the diagram. */
  summary: string;
  ccdTemperature?: number;
  baseTemperature?: number;
  /** If the temperature of the base has reached the limits of the alerts. */
  baseTone: Tone;
  /** In percent. */
  coolerPower?: number;
  /** Whether the camera and its computer have power. */
  power?: boolean;
  computerPower?: boolean;
  /** UNIX time, in milliseconds, of the last status. */
  date?: number;
}

export interface GfaKeywords {
  /** The last values of the keywords of fliswarm for each camera. */
  statuses: readonly Keyword[];
  exposures: readonly Keyword[];
  nodes: readonly Keyword[];
  /** `jaeger.power_gfa` and `jaeger.power_nuc`. */
  power?: Keyword;
  computerPower?: Keyword;
}

function formatTemperature(value: number | undefined) {
  return value === undefined ? 'No data' : `${value.toFixed(1)}°C`;
}

/**
 * The state of a guide camera. The values of `fliswarm.status` are the name of the
 * camera and those in `_status_internal`, in `camera.py` in flicamera.
 */
export function getGfa(id: number, keywords: GfaKeywords, now: number): Gfa {
  const find = (list: readonly Keyword[]) =>
    list.find((keyword) => getString(keyword) === `gfa${id}`);
  const isRecent = (keyword: Keyword | undefined) =>
    keyword !== undefined && now - keyword.date < MAX_STATUS_AGE;

  const status = find(keywords.statuses);
  const exposure = find(keywords.exposures);
  const node = find(keywords.nodes);

  const base = getNumber(status, 17);
  const ccd = getNumber(status, 16);
  const tone = getLimitTone(base, BASE_LIMITS);
  const isHot = isProblem(tone);

  const gfa = {
    id,
    summary: formatTemperature(isHot ? base : ccd),
    ccdTemperature: ccd,
    baseTemperature: base,
    baseTone: tone,
    coolerPower: getNumber(status, 19),
    power: getBoolean(keywords.power, id - 1),
    computerPower: getBoolean(keywords.computerPower, id - 1),
    date: status?.date,
  };

  if (!isRecent(status)) {
    gfa.summary = 'No data';
    if (gfa.power === false) {
      return { ...gfa, tone: 'off', text: 'Power off', summary: 'Off' };
    }
    if (gfa.computerPower === false) {
      return { ...gfa, tone: 'off', text: 'Computer off', summary: 'Off' };
    }
    if (getBoolean(node, 3) === false || getBoolean(node, 4) === false) {
      return { ...gfa, tone: 'error', text: 'Computer not responding' };
    }
    return status
      ? { ...gfa, tone: 'warning', text: 'Not responding' }
      : { ...gfa, tone: 'unknown', text: 'Unknown' };
  }

  if (isHot) return { ...gfa, tone, text: 'Too hot' };
  const state = getString(exposure, 2);
  if (state === 'failed') return { ...gfa, tone: 'error', text: 'Failed' };
  if (isRecent(exposure) && state === 'integrating') {
    return { ...gfa, tone: 'info', text: 'Exposing' };
  }
  if (isRecent(exposure) && state === 'reading') {
    return { ...gfa, tone: 'reading', text: 'Reading' };
  }
  return { ...gfa, tone: 'success', text: 'Ready' };
}
