/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: focus.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getNumber } from 'renderer/keywords';

export interface FocusPoint {
  camera: string;
  /** The number of the camera, to identify the point. */
  number: number;
  /** Focus offset, in microns at the focal plane unless it has been converted. */
  x: number;
  /** FWHM, in arcsec. */
  y: number;
}

export interface Limits {
  x: [number, number];
  y: [number, number];
}

export interface FocusFit {
  a: number;
  b: number;
  c: number;
  exposure: number | undefined;
  /** The offset with the minimum FWHM. The parabola may not have one. */
  offset: number | undefined;
  /** The FWHM at that offset, in arcsec. */
  fwhm: number | undefined;
  r2: number | undefined;
}

const X_BUFFER = 50;
const Y_BUFFER = 0.5;
const CURVE_POINTS = 100;
/** Sent by cherno for all the values if the fit failed. */
const FAILED = -999;

/** The data is `exposure, camera, fwhm, offset, camera, fwhm, offset...`. */
export function parseFocusData(keyword: Keyword | undefined): FocusPoint[] {
  const points: FocusPoint[] = [];
  const length = keyword?.values.length ?? 0;

  for (let ii = 1; ii + 2 < length; ii += 3) {
    const camera = getNumber(keyword, ii);
    const y = getNumber(keyword, ii + 1);
    const x = getNumber(keyword, ii + 2);
    if (camera === undefined || x === undefined || y === undefined) continue;
    points.push({ camera: `GFA${camera}`, number: camera, x, y });
  }

  return points;
}

export function getLimits(
  keyword: Keyword | undefined,
  points: readonly FocusPoint[]
): Limits {
  if (!keyword) {
    return { x: [-500 - X_BUFFER, 500 + X_BUFFER], y: [0, 2 + Y_BUFFER] };
  }

  // The limits always include zero.
  const xs = [0, ...points.map((point) => point.x)];
  const ys = [0, ...points.map((point) => point.y)];
  return {
    x: [Math.min(...xs) - X_BUFFER, Math.max(...xs) + X_BUFFER],
    y: [Math.min(...ys), Math.max(...ys) + Y_BUFFER],
  };
}

/** The fit is `exposure, fwhm, a, b, c, r2, delta_focus`. */
export function parseFocusFit(
  keyword: Keyword | undefined
): FocusFit | undefined {
  const a = getNumber(keyword, 2);
  const b = getNumber(keyword, 3);
  const c = getNumber(keyword, 4);
  if (a === undefined || b === undefined || c === undefined) return undefined;
  if ([a, b, c].every((value) => value === FAILED)) return undefined;

  // Otherwise it has a maximum. cherno does not correct the focus in that case.
  const hasMinimum = a > 0;
  return {
    a,
    b,
    c,
    exposure: getNumber(keyword, 0),
    offset: hasMinimum ? -b / 2 / a : undefined,
    fwhm: hasMinimum ? getNumber(keyword, 1) : undefined,
    r2: getNumber(keyword, 5),
  };
}

/** Where the offsets are measured. */
export type Units = 'secondary' | 'focalPlane';

/**
 * Converts the results from microns at the focal plane, as cherno sends them, to how much
 * the secondary has to move, as in the focus error and the corrections of the guider. The
 * sensitivity is how much the focal plane moves for each micron of the secondary, in the
 * opposite direction. See `delta_focus` in `guider.py`, in cherno.
 */
export function toSecondary(
  points: readonly FocusPoint[],
  limits: Limits,
  fit: FocusFit | undefined,
  sensitivity: number
) {
  const convert = (x: number) => (x === 0 ? 0 : -x / sensitivity);
  const [min, max] = limits.x;
  return {
    points: points.map((point) => ({ ...point, x: convert(point.x) })),
    limits: { ...limits, x: [convert(max), convert(min)] } as Limits,
    fit: fit && {
      ...fit,
      a: fit.a * sensitivity ** 2,
      b: -fit.b * sensitivity,
      offset: fit.offset === undefined ? undefined : convert(fit.offset),
    },
  };
}

export function fitCurve({ a, b, c }: FocusFit, [min, max]: [number, number]) {
  const step = (max - min) / (CURVE_POINTS - 1);
  const x = Array.from({ length: CURVE_POINTS }, (_, ii) => min + step * ii);
  return { x, y: x.map((v) => a * v * v + b * v + c) };
}

export function getSecFocusKeyword(observatory: string) {
  return observatory === 'APO' ? 'tcc.SecFocus' : 'lcotcc.secFocus';
}
