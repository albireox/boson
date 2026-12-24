/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: scales.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Limits } from './limits';
import type { Pixels } from './readImage';

/** Converts a value between 0 and 1, the limits, to a position in the colour map. */
export type Scale = (value: number) => number;

// The functions and constants are those of DS9. See
// https://ds9.si.edu/doc/ref/how.html#Scales
const EXPONENT = 1000;

const FUNCTIONS = {
  linear: (x: number) => x,
  log: (x: number) => Math.log(EXPONENT * x + 1) / Math.log(EXPONENT),
  power: (x: number) => (EXPONENT ** x - 1) / EXPONENT,
  sqrt: (x: number) => Math.sqrt(x),
  squared: (x: number) => x * x,
  asinh: (x: number) => Math.asinh(10 * x) / 3,
  sinh: (x: number) => Math.sinh(3 * x) / 10,
};

export type ScaleName = keyof typeof FUNCTIONS | 'histeq';

export const SCALES: ScaleName[] = [
  'linear',
  'log',
  'histeq',
  'power',
  'sqrt',
  'squared',
  'asinh',
  'sinh',
];

const HISTOGRAM_SIZE = 16384;

/** Uses each colour in the same number of pixels, approximately. */
function createHistogramScale(pixels: Pixels, [low, high]: Limits): Scale {
  const factor = (HISTOGRAM_SIZE - 1) / (high - low);
  const cumulative = new Float64Array(HISTOGRAM_SIZE);
  for (let i = 0; i < pixels.length; i += 1) {
    const index = (pixels[i] - low) * factor;
    if (index >= 0 && index < HISTOGRAM_SIZE)
      cumulative[Math.floor(index)] += 1;
  }

  for (let i = 1; i < HISTOGRAM_SIZE; i += 1) {
    cumulative[i] += cumulative[i - 1];
  }
  const first = cumulative[0];
  const total = cumulative[HISTOGRAM_SIZE - 1] - first;
  return (value) =>
    total === 0
      ? value
      : (cumulative[Math.floor(value * (HISTOGRAM_SIZE - 1))] - first) / total;
}

export function createScale(
  name: ScaleName,
  pixels: Pixels,
  limits: Limits
): Scale {
  return name === 'histeq'
    ? createHistogramScale(pixels, limits)
    : FUNCTIONS[name];
}
