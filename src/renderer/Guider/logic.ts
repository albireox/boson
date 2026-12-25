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
  if (!status) return { text: 'Unknown' };
  const bits = getStatusBits(status);
  const [, text, color] = STATUS.find(([bit]) => bits & bit) ?? [
    0,
    'Unknown',
    'error' as const,
  ];
  return { text, color };
}

/** Whether the guider has nothing to stop. Not if its status is not known. */
export function isIdle(status: Keyword | undefined) {
  return Boolean(getStatusBits(status) & GuiderStatus.IDLE);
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
  /** The name in the commands, or `null` if it is never corrected. */
  axis: string | null;
  label: string;
  unit: string;
  measured: string;
  applied: string;
  /** K, Ti, and Td. */
  pid: string[];
}

/** The rows of the table with the last fit and the corrections. */
export function getGuideRows(
  keywords: Partial<Record<`cherno.${string}`, Keyword>>
): GuideRow[] {
  const fit = keywords['cherno.astrometry_fit'];
  const correction = keywords['cherno.correction_applied'];

  // The last ones are the offsets in RA, declination, rotation, and scale.
  const getMeasured = (fromEnd: number) =>
    getNumber(fit, (fit?.values.length ?? 0) - fromEnd);
  // The corrections of a previous fit are not relevant any more.
  const isRecent = correction && (!fit || correction.id > fit.id);
  const getApplied = (index: number) =>
    getNumber(isRecent ? correction : undefined, index);

  const getRow = (
    axis: string,
    label: string,
    unit: string,
    decimals: number,
    measured: number | undefined,
    applied: number | undefined
  ): GuideRow => ({
    axis,
    label,
    unit,
    measured: formatValue(measured, decimals),
    applied: formatValue(applied, decimals),
    pid: getStrings(keywords[`cherno.pid_${axis}`]),
  });

  return [
    getRow('ra', 'RA', '"', 3, getMeasured(4), getApplied(0)),
    getRow('dec', 'Dec', '"', 3, getMeasured(3), getApplied(1)),
    getRow('rot', 'Rotator', '"', 1, getMeasured(2), getApplied(2)),
    getRow(
      'focus',
      'Focus',
      'µm',
      1,
      getNumber(keywords['cherno.focus_fit'], 6),
      getApplied(4)
    ),
    {
      axis: null,
      label: 'Scale',
      unit: '',
      measured: formatValue(getMeasured(1), 6),
      applied: '',
      pid: [],
    },
  ];
}

/** The guider uses -999 for what it could not measure. */
function formatValue(value: number | undefined, decimals: number) {
  if (value === undefined || value === -999) return '-';
  // Without the sign of the zero.
  return (Number(value.toFixed(decimals)) + 0).toFixed(decimals);
}

export interface CameraRow {
  camera: string;
  /** Undefined if the camera was not in the last exposure processed. */
  solved?: boolean;
  /** How it was solved. */
  method: string;
  fwhm: string;
  /** The number of sources that are valid. */
  sources: string;
  rms: string;
  /** Whether it was included in the fit. */
  isFitted: boolean;
}

const CAMERAS = [1, 2, 3, 4, 5, 6];

/**
 * The results of each camera in the last exposure processed. `solutions` and `fwhms` are
 * the last `cherno.camera_solution` and `cherno.fwhm_camera` of each camera, and `rms` is
 * `cherno.fit_rms_camera`. The guider sends the FWHM, then the solutions, and then the
 * RMS, and does not send the first and last ones if they could not be measured.
 */
export function getCameraRows(
  solutions: readonly Keyword[],
  fwhms: readonly Keyword[],
  rms: Keyword | undefined
): CameraRow[] {
  const last = solutions.reduce<Keyword | undefined>(
    (current, keyword) =>
      !current || keyword.id > current.id ? keyword : current,
    undefined
  );
  // The numbers start again each day, so the last one may not be the highest.
  const exposure = getNumber(last, 1);
  const find = (keywords: readonly Keyword[], camera: string) =>
    exposure === undefined
      ? undefined
      : keywords.find(
          (keyword) =>
            getString(keyword) === camera && getNumber(keyword, 1) === exposure
        );
  const fit = rms && last && rms.id > last.id ? rms : undefined;

  return CAMERAS.map((number) => {
    const camera = `gfa${number}`;
    const solution = find(solutions, camera);
    const fwhm = find(fwhms, camera);
    return {
      camera,
      solved: getBoolean(solution, 2),
      method: getString(solution, 8) ?? '',
      fwhm: formatValue(getNumber(fwhm, 2), 2),
      sources: formatValue(getNumber(fwhm, 4), 0),
      // First the global one, and then the RMS and whether it is used for each camera.
      rms: formatValue(getNumber(fit, 2 * number - 1), 3),
      isFitted: getBoolean(fit, 2 * number) ?? false,
    };
  });
}

/** The offsets that a user has added to the position of the field, if any. */
export function getFieldOffset(offset: Keyword | undefined) {
  const values = [0, 1, 2].map((index) => getNumber(offset, index) ?? 0);
  if (values.every((value) => value === 0)) return null;
  return values.map((value) => `${round(value)}"`).join(', ');
}

/** Parses a number typed by the user. */
export function parseNumber(text: string) {
  const number = text.trim() === '' ? NaN : Number(text);
  return Number.isFinite(number) ? number : null;
}
