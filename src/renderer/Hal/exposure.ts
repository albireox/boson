/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: exposure.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import isExposing, { type CameraStates } from 'renderer/hooks/isExposing';
import { getNumber, getString } from 'renderer/keywords';
import { EXPOSE_DEFAULTS } from './macros';
import type { ExposeOptions } from './commands';

/** Approximate duration of the exposures of the expose macro, for each camera. */
export function estimateExposure(options: ExposeOptions, observatory: string) {
  const { stages, pairs } = options;
  const result: { boss?: string; apogee?: string } = {};

  // HAL decides the cameras and exposure times.
  if (stages.includes('auto')) return result;

  const overhead = observatory === 'APO' ? 80 : 40;
  const readout = observatory === 'APO' ? 67 : 35;
  const type = pairs ? 'AB' : 'A';
  const count = parseInt(options.count || EXPOSE_DEFAULTS.count, 10);
  const format = (value: number) =>
    Number.isFinite(value) ? String(Math.round(value)) : '?';

  if (stages.length === 0 || stages.includes('expose_boss')) {
    const time = parseFloat(options.bossTime || EXPOSE_DEFAULTS.bossExptime);
    const total = count * (time + overhead);
    result.boss = `BOSS: ~${format(total)} s (${format(count)}x${format(time)})`;
    if (stages.length === 0 || stages.includes('expose_apogee')) {
      result.apogee = `APOGEE: ~${format(total - readout)} s (${format(count)}x${type})`;
    }
  } else {
    const reads = parseInt(
      options.apogeeReads || EXPOSE_DEFAULTS.apogeeReads,
      10
    );
    const total = count * 10.6 * reads * (pairs ? 2 : 1);
    result.apogee = `APOGEE: ~${format(total)} s (${format(count)} ${type})`;
  }

  return result;
}

export interface ExposureState {
  current: number;
  count: number;
  /** Seconds left and total seconds. */
  remaining: number;
  total: number;
}

/**
 * Reads `hal.exposure_state_boss`, `current,count,etr,total`, or
 * `hal.exposure_state_apogee`, `current,count,?,?,etr,total`.
 */
export function getExposureState(
  keyword: Keyword | undefined,
  camera: 'boss' | 'apogee'
): ExposureState | undefined {
  if (!keyword) return undefined;
  const etr = camera === 'boss' ? 2 : 4;
  return {
    current: getNumber(keyword, 0) ?? 0,
    count: getNumber(keyword, 1) ?? 0,
    remaining: Math.max(getNumber(keyword, etr) ?? 0, 0),
    total: getNumber(keyword, etr + 1) ?? 0,
  };
}

/** Seconds left, `elapsed` milliseconds after HAL reported `remaining`. */
export function getTimeLeft(remaining: number, elapsed: number) {
  return Math.max(remaining - Math.floor(Math.max(elapsed, 0) / 1000), 0);
}

/** Percentage of the exposure that has been completed. */
export function getProgress(left: number, total: number) {
  if (total <= 0) return 0;
  return Math.min(Math.max(((total - left) / total) * 100, 0), 100);
}

/**
 * Whether there may be exposures to stop. Only `false` if it is known that there are none:
 * the state of both spectrographs is current, and none is exposing or reading.
 */
export function mayBeExposing(
  states: CameraStates,
  observatory: string,
  isCurrent: (keyword: Keyword | undefined) => boolean
) {
  const boss = observatory === 'LCO' ? states.yao : states.boss;
  const isKnown = [boss, states.apogee].every(
    (keyword) => isCurrent(keyword) && getString(keyword)
  );
  return !isKnown || isExposing(states, observatory, { readingOk: false });
}
