/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: fit.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The calculations of the focus sweep. From boson-scripts.

export interface Point {
  /** Focus of the secondary, in microns. */
  focus: number;
  /** In arcsec. */
  fwhm: number;
}

/** Positions needed to trust the fit, which has three coefficients. */
const MIN_POINTS = 4;

export function getMedian(values: readonly number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return undefined;
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** The positions of the sweep, in microns, from the lowest to the highest. */
export function getPositions(center: number, points: number, step: number) {
  return Array.from(
    { length: points },
    (_, index) => center + (index - (points - 1) / 2) * step
  );
}

/**
 * Changes the order of the positions, which must be sorted, so that the focus does not follow
 * the time. Otherwise a change in the seeing during the sweep looks like a change in focus.
 * Starts in the centre and then goes to each side in turn. For example, with seven positions
 * and a step of 50, the order is 0, 100, -50, 150, -100, 50, and -150 from the centre.
 */
export function getMixedOrder(positions: readonly number[]) {
  const center = Math.floor((positions.length - 1) / 2);
  const below = positions.slice(0, center).reverse();
  const above = positions.slice(center + 1);
  // One side starts halfway. If not, both would go away from the centre with time.
  const half = Math.floor(above.length / 2);
  const shifted = [...above.slice(half), ...above.slice(0, half)];
  return [
    positions[center],
    ...shifted.flatMap((focus, index) => [
      focus,
      ...below.slice(index, index + 1),
    ]),
  ];
}

/**
 * The median FWHM of the cameras. The values of `cherno.focus_data` are `exposure, camera,
 * fwhm, offset, camera, fwhm, offset...`, only with the cameras that could measure it.
 */
export function getFwhm(values: readonly unknown[]) {
  return getMedian(
    values
      .filter((_, index) => index % 3 === 2)
      .map(Number)
      .filter((fwhm) => Number.isFinite(fwhm) && fwhm > 0)
  );
}

/**
 * The minimum of the parabola that fits the points. Fails if there is not one that can be
 * trusted, in which case the focus should not be changed.
 */
export function getBestFocus(points: readonly Point[]): Point {
  if (points.length < MIN_POINTS) {
    throw new Error(
      `there are ${points.length} positions with a FWHM, and ${MIN_POINTS} are needed`
    );
  }

  // Least squares, with the focus relative to its mean and scaled, so that the powers are
  // not large numbers.
  const focus = points.map((point) => point.focus);
  const mean = focus.reduce((total, value) => total + value, 0) / focus.length;
  const scale = Math.max(...focus.map((value) => Math.abs(value - mean)));
  const x = focus.map((value) => (value - mean) / scale);
  const sum = (getTerm: (x: number, y: number) => number) =>
    x.reduce((total, value, ii) => total + getTerm(value, points[ii].fwhm), 0);

  // The sum of x is zero.
  const n = points.length;
  const x2 = sum((v) => v ** 2);
  const x3 = sum((v) => v ** 3);
  const x4 = sum((v) => v ** 4);
  const y = sum((_, fwhm) => fwhm);
  const xy = sum((v, fwhm) => v * fwhm);
  const x2y = sum((v, fwhm) => v ** 2 * fwhm);
  const a =
    (x2y - (x3 * xy) / x2 - (x2 * y) / n) / (x4 - x3 ** 2 / x2 - x2 ** 2 / n);
  const b = (xy - a * x3) / x2;
  const c = (y - a * x2) / n;

  if (!(a > 0)) throw new Error('the FWHM does not have a minimum');
  const best = {
    focus: mean - (b / (2 * a)) * scale,
    fwhm: c - b ** 2 / (4 * a),
  };
  if (best.focus < Math.min(...focus) || best.focus > Math.max(...focus)) {
    throw new Error(
      `the minimum, at ${best.focus.toFixed(1)} µm, is outside the positions with a FWHM`
    );
  }
  if (!(best.fwhm > 0)) throw new Error('the fit is not valid');
  return best;
}
