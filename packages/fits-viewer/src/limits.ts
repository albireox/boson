/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: limits.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { FitsImage, Pixels } from './readImage';

/** The values shown with the first and last colours. */
export type Limits = [minimum: number, maximum: number];

/** How to choose the limits. */
export const LIMITS = ['zscale', 'dataminmax'] as const;

export type LimitsName = (typeof LIMITS)[number];

/** The minimum and maximum of the values that are not NaN or infinite. */
export function getDataLimits(pixels: Pixels): Limits {
  let minimum = Infinity;
  let maximum = -Infinity;
  for (let i = 0; i < pixels.length; i += 1) {
    const value = pixels[i];
    if (value < minimum && value !== -Infinity) minimum = value;
    if (value > maximum && value !== Infinity) maximum = value;
  }
  return minimum <= maximum ? [minimum, maximum] : [0, 0];
}

/** Values from a grid that covers the image, sorted. */
function getSample(image: FitsImage, size: number, valuesPerRow: number) {
  const { width, height, pixels } = image;
  const columnStep = Math.max(
    2,
    Math.ceil(width / Math.min(width, valuesPerRow))
  );
  const columns = Math.ceil(width / columnStep);
  const rows = Math.max(
    Math.max(1, Math.floor(size / valuesPerRow)),
    Math.min(height, Math.ceil(size / columns))
  );
  const rowStep = Math.max(2, Math.floor(height / rows));

  const sample: number[] = [];
  for (let y = Math.floor((rowStep - 1) / 2); y < height - 1; y += rowStep) {
    for (let x = 0; x < width; x += columnStep) {
      const value = pixels[y * width + x];
      if (Number.isFinite(value)) sample.push(value);
    }
  }
  return sample.sort((a, b) => a - b);
}

/**
 * Fits a line to the sample, ignoring the values that are too far from it. Returns the
 * slope, or `null` if there are not enough values left.
 */
function fitSlope(sample: number[]) {
  const n = sample.length;
  const threshold = 2.5;
  const iterations = 5;
  const minimumValues = Math.max(5, Math.floor(n * 0.5));
  // When a value is rejected, so are those next to it.
  const grow = Math.max(1, Math.round(n * 0.01));

  // From -1 to 1, to reduce the numerical errors.
  const scale = 2 / (n - 1);
  const rejected = new Uint8Array(n);

  let valid = n;
  let slope = 0;
  let firstSlope: number | null = null;
  for (let iteration = 0; iteration <= iterations; iteration += 1) {
    let [sumX, sumXX, sumZ, sumXZ] = [0, 0, 0, 0];
    for (let i = 0; i < n; i += 1) {
      if (rejected[i]) continue;
      const x = i * scale - 1;
      sumX += x;
      sumXX += x * x;
      sumZ += sample[i];
      sumXZ += x * sample[i];
    }
    slope = (valid * sumXZ - sumX * sumZ) / (valid * sumXX - sumX * sumX);
    const intercept = (sumZ - slope * sumX) / valid;
    firstSlope ??= slope;
    if (iteration === iterations) break;

    const residuals = sample.map(
      (z, i) => z - (slope * (i * scale - 1) + intercept)
    );
    let sumSquares = 0;
    for (let i = 0; i < n; i += 1) {
      if (!rejected[i]) sumSquares += residuals[i] ** 2;
    }
    // The mean of the residuals is zero, since they are from the fit.
    const limit = threshold * Math.sqrt(sumSquares / (valid - 1));

    const previous = valid;
    const isOutlier = residuals.map(
      (residual, i) => !rejected[i] && Math.abs(residual) > limit
    );
    isOutlier.forEach((outlier, i) => {
      if (outlier) {
        rejected.fill(1, Math.max(0, i - grow), Math.min(n, i + grow));
      }
    });
    valid = rejected.reduce((count, value) => count - value, n);
    if (valid < minimumValues) return null;
    if (valid === previous) break;
  }

  const result = slope * scale;
  return Math.abs(result) < 0.001 ? firstSlope! * scale : result;
}

/**
 * Limits that show the values near the median, which is where the sky and the faint objects
 * are. It is the zscale algorithm of IRAF, with the parameters used by DS9.
 */
export function getZscaleLimits(
  image: FitsImage,
  { contrast = 0.25, sampleSize = 600, valuesPerRow = 120 } = {}
): Limits {
  const sample = getSample(image, sampleSize, valuesPerRow);
  const n = sample.length;
  if (n < 5) return getDataLimits(image.pixels);

  const minimum = sample[0];
  const maximum = sample[n - 1];
  const slope = fitSlope(sample);
  if (slope === null) return [minimum, maximum];

  const center = Math.floor((n + 1) / 2);
  const median =
    n % 2 === 1
      ? sample[center - 1]
      : (sample[center - 1] + sample[center]) / 2;
  return [
    Math.max(minimum, median - ((center - 1) * slope) / contrast),
    Math.min(maximum, median + ((n - center) * slope) / contrast),
  ];
}

export function getLimits(image: FitsImage, name: LimitsName) {
  return name === 'zscale'
    ? getZscaleLimits(image)
    : getDataLimits(image.pixels);
}
