/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: mean.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { hasGap, type Iteration } from 'renderer/GuideMonitor/iterations';

/** The number of exposures, as in STUI. */
export const MEAN_LENGTH = 5;

/**
 * The mean of the last values at each iteration. It starts again in each field, or if the
 * guider was stopped.
 */
export function getRunningMeans(
  iterations: readonly Iteration[],
  getValue: (iteration: Iteration) => number | undefined
): ReadonlyMap<Iteration, number> {
  const means = new Map<Iteration, number>();
  let values: number[] = [];
  let previous: Iteration | undefined;

  for (const iteration of iterations) {
    if (previous && hasGap(previous, iteration)) values = [];
    previous = iteration;
    const value = getValue(iteration);
    if (value === undefined) continue;
    values = [...values, value].slice(-MEAN_LENGTH);
    means.set(
      iteration,
      values.reduce((sum, item) => sum + item, 0) / values.length
    );
  }
  return means;
}
