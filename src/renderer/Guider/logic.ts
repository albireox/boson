/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: logic.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import type { StatusColor } from 'renderer/components';
import {
  getBoolean,
  getNumber,
  getString,
  getStrings,
} from 'renderer/keywords';

/** The bits of `cherno.guider_status`. See `GuiderStatus` in cherno. */
const GuiderStatus = {
  IDLE: 1 << 0,
  EXPOSING: 1 << 1,
  PROCESSING: 1 << 2,
  CORRECTING: 1 << 3,
  STOPPING: 1 << 4,
  FAILED: 1 << 5,
  WAITING: 1 << 6,
} as const;

/** How to show each status, in order of priority. */
const STATUS: [number, string, StatusColor | undefined][] = [
  [GuiderStatus.FAILED, 'Error', 'error'],
  [GuiderStatus.STOPPING, 'Stopping', 'warning'],
  [GuiderStatus.EXPOSING, 'Exposing', 'success'],
  [GuiderStatus.CORRECTING, 'Correcting', 'success'],
  [GuiderStatus.PROCESSING, 'Processing', 'success'],
  [GuiderStatus.WAITING, 'Waiting', undefined],
  [GuiderStatus.IDLE, 'Idle', undefined],
];

export interface Badge {
  text: string;
  color?: StatusColor;
}

function getStatusBits(status: Keyword | undefined) {
  // It can be a hexadecimal number, which is received as text.
  return Number(getString(status) ?? NaN);
}

/** Describes `cherno.guider_status`. */
export function describeStatus(status: Keyword | undefined): Badge {
  if (!status) return { text: 'Idle' };
  const bits = getStatusBits(status);
  const [, text, color] = STATUS.find(([bit]) => bits & bit) ?? [
    0,
    'Unknown',
    'error' as const,
  ];
  return { text, color };
}

export function isGuiding(status: Keyword | undefined) {
  const bits = getStatusBits(status);
  return !Number.isNaN(bits) && !(bits & GuiderStatus.IDLE);
}

function round(value: number) {
  return Number(value.toFixed(2));
}

/** Describes the last fit. The values that are not known are not included. */
export function describeFit(
  acquisitionValid: Keyword | undefined,
  guideRms: Keyword | undefined,
  astrometryFit: Keyword | undefined
) {
  const solved = getBoolean(acquisitionValid) ?? false;
  // If it did not acquire the other values may not be recent.
  const hasColors = !acquisitionValid || solved;

  const describe = (
    name: string,
    value: number | undefined,
    [good, bad]: [number, number]
  ): Badge | null => {
    if (value === undefined) return null;
    if (value < 0) return { text: `${name} ?` };

    let color: StatusColor = 'error';
    if (value < good) color = 'success';
    else if (value < bad) color = 'warning';
    return {
      text: `${name} ${round(value)}"`,
      color: hasColors ? color : undefined,
    };
  };

  return {
    solved,
    rms: describe('RMS', getNumber(guideRms, 3), [0.07, 0.1]),
    fwhm: describe('FWHM', getNumber(astrometryFit, 4), [1.5, 2.5]),
  };
}

/** The number of the last exposure, from `fliswarm.filename_bundle`. */
export function getExposureNumber(bundle: Keyword | undefined) {
  const path = getString(bundle);
  if (!path?.includes('gfa')) return null;
  const match = path.match(/([0-9]{4})\.fits/);
  return match ? parseInt(match[1], 10) : null;
}

/** Whether the guide cameras are exposing or reading. */
export function areCamerasBusy(exposureState: Keyword | undefined) {
  if (!getString(exposureState)?.startsWith('gfa')) return false;
  return getString(exposureState, 2) !== 'idle';
}

export type Exposure =
  | { phase: 'idle' | 'reading' }
  /** `start` is the UNIX time, and `duration` is in seconds. */
  | { phase: 'integrating'; start: number; duration: number };

/**
 * Updates the state of the exposure with `fliswarm.exposure_state`, which has the
 * camera, its name, the state, the type of image, the exposure time, the remaining time,
 * and the current and total number of images in the stack. All the cameras send it.
 */
export function updateExposure(current: Exposure, keyword: Keyword): Exposure {
  if (!getString(keyword, 1)?.startsWith('gfa')) return current;

  const phase = getString(keyword, 2);
  if (phase === current.phase) return current;

  switch (phase) {
    case 'integrating':
      return {
        phase,
        start: keyword.date,
        duration: (getNumber(keyword, 4) ?? 0) * (getNumber(keyword, 7) ?? 1),
      };
    case 'reading':
    case 'idle':
      return { phase };
    default:
      return current;
  }
}

export interface GuideRow {
  axis: string;
  measured?: number;
  applied?: number;
  /** Kp, Ki, and Kd. */
  pid: string[];
}

/** The rows of the table with the last fit and the corrections. */
export function getGuideRows(
  keywords: Partial<Record<`cherno.${string}`, Keyword>>
): GuideRow[] {
  const fit = keywords['cherno.astrometry_fit'];
  const correction = keywords['cherno.correction_applied'];

  // The last ones are the offsets in RA, declination, rotation, and scale.
  const measured = (fromEnd: number) => {
    const index = (fit?.values.length ?? 0) - fromEnd;
    return validOffset(getNumber(fit, index));
  };
  // The corrections of a previous fit are not relevant any more.
  const isRecent = correction && (!fit || correction.id > fit.id);
  const applied = (index: number) =>
    getNumber(isRecent ? correction : undefined, index);

  return [
    {
      axis: 'RA',
      measured: measured(4),
      applied: applied(0),
      pid: getStrings(keywords['cherno.pid_ra']),
    },
    {
      axis: 'Declination',
      measured: measured(3),
      applied: applied(1),
      pid: getStrings(keywords['cherno.pid_dec']),
    },
    {
      axis: 'Rotator',
      measured: measured(2),
      applied: applied(2),
      pid: getStrings(keywords['cherno.pid_rot']),
    },
    {
      axis: 'Focus',
      measured: validOffset(getNumber(keywords['cherno.focus_fit'], 6)),
      applied: applied(4),
      pid: getStrings(keywords['cherno.pid_focus']),
    },
    { axis: 'Scale', measured: measured(1), pid: [] },
  ];
}

/** The guider uses -999 for the offsets that it could not measure. */
function validOffset(offset: number | undefined) {
  return offset !== undefined && offset > -999 ? offset : undefined;
}

/** Parses a number typed by the user. */
export function parseNumber(text: string) {
  const number = text.trim() === '' ? NaN : Number(text);
  return Number.isFinite(number) ? number : null;
}

/**
 * The command to offset an axis. The offset is in arcsec, except for the focus, which is
 * in microns. Returns `null` if the axis does not accept offsets.
 */
export function getOffsetCommand(axis: string, offset: number) {
  const degrees = offset / 3600;
  switch (axis) {
    case 'RA':
      return `tcc offset arc ${degrees}, 0.0 /computed`;
    case 'Declination':
      return `tcc offset arc 0.0, ${degrees} /computed`;
    case 'Rotator':
      return `tcc offset guide 0.0, 0.0, ${degrees} /computed`;
    case 'Focus':
      return `tcc set focus=${offset} /incremental`;
    default:
      return null;
  }
}
