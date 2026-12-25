/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: values.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What the collimation window shows, from the values of the keywords.

import type { Keyword } from 'renderer/api';
import { getCameraLabel } from 'renderer/FitsFrame/files';
import { getNumber, getString } from 'renderer/keywords';

export function isSlewing(axisCmdState: Keyword | undefined) {
  return [0, 1, 2].some(
    (index) => getString(axisCmdState, index) === 'Slewing'
  );
}

export function getAxes(
  axePos: Keyword | undefined,
  axisCmdState: Keyword | undefined
) {
  return ['AZ', 'ALT', 'ROT'].map((name, index) => ({
    name,
    position: getString(axePos, index)?.slice(0, 6) ?? '?',
    state: getString(axisCmdState, index) ?? 'Unknown',
  }));
}

export function getMirrorRow(
  orientation: Keyword | undefined,
  state: Keyword | undefined
) {
  return {
    state: getString(state) ?? 'Unknown',
    values: [0, 1, 2, 3, 4].map(
      (index) => getString(orientation, index) ?? '?'
    ),
  };
}

/** The positions of the cameras in the plot of the mirror, seen from the focal plane. */
export function getCameraPositions(rotPos: number) {
  const angle = ((rotPos + 90.0) * Math.PI) / 180.0;
  const position = (value: number) => ({
    x: Math.cos(value) * 0.75,
    y: Math.sin(value) * 0.75,
  });

  return {
    angle: Math.round((angle * 180) / Math.PI),
    gfa2: position(angle),
    gfa5: position(angle + Math.PI),
  };
}

export function getRotatorPosition(axePos: Keyword | undefined) {
  const value = getNumber(axePos, 2);
  return value !== undefined && Number.isFinite(value) ? value : undefined;
}

/** Text for an image, with the camera and the number of the image. */
export function getImageLabel(path: string | null) {
  const parts = path?.split('/').at(-1)?.split('-');
  if (!parts || parts.length < 2) return undefined;
  return `${getCameraLabel(parts[1])}: ${parts.at(-1)?.split('.')[0]}`;
}

export function getExposureNumber(bundle: Keyword | undefined) {
  const path = getString(bundle);
  if (!path?.includes('gfa')) return undefined;
  const match = path.match(/([0-9]{4})\.fits/);
  return match ? parseInt(match[1], 10) : undefined;
}

export interface ExposureProgress {
  state: string;
  /** Whether we have seen the camera idle, so we know when exposures start. */
  seenIdle: boolean;
  phase: 'idle' | 'integrating' | 'reading';
  /** In seconds. */
  duration: number;
  /** UNIX time, in milliseconds. */
  start: number;
}

export const NO_EXPOSURE: ExposureProgress = {
  state: 'idle',
  seenIdle: false,
  phase: 'idle',
  duration: 0,
  start: 0,
};

/** Follows `fliswarm.exposure_state`. */
export function updateExposure(
  previous: ExposureProgress,
  keyword: Keyword
): ExposureProgress {
  if (!getString(keyword, 1)?.startsWith('gfa')) return previous;

  const state = getString(keyword, 2) ?? '';
  const seenIdle = previous.seenIdle || state === 'idle';
  if (state === previous.state) return { ...previous, seenIdle };

  const next = { ...previous, state, seenIdle };
  if (state === 'integrating' && previous.phase !== 'integrating') {
    const duration =
      (getNumber(keyword, 4) ?? 0) * (getNumber(keyword, 7) ?? 0);
    return { ...next, phase: 'integrating', duration, start: keyword.date };
  }
  if (state === 'reading') return { ...next, phase: 'reading' };
  if (state === 'idle') return { ...next, phase: 'idle' };
  return next;
}
