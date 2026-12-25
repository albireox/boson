/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: data.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The values of the monitored keywords, and how to plot them.

export interface Sample {
  id: number;
  /** UNIX time, in milliseconds. */
  time: number;
  value: number | null;
}

/** How much time is plotted, in milliseconds. */
export const TIME_RANGE = 1800 * 1000;

/**
 * Adds samples, ignoring those that we already have, and removes those that are too old
 * to be plotted. It keeps the last one before `start`, which is still the value then.
 */
export function addSamples(
  samples: readonly Sample[],
  incoming: readonly Sample[],
  start: number
): Sample[] {
  const ids = new Set(samples.map((sample) => sample.id));
  const added = incoming.filter((sample) => !ids.has(sample.id));
  if (added.length === 0) return samples as Sample[];

  const all = [...samples, ...added].sort(
    (a, b) => a.time - b.time || a.id - b.id
  );
  let first = 0;
  while (first + 1 < all.length && all[first + 1].time <= start) first += 1;
  return first > 0 ? all.slice(first) : all;
}

/** The times at which the values are plotted: two in each interval, and the end. */
export function getTimes(end: number, intervals: number) {
  const start = end - TIME_RANGE;
  const width = TIME_RANGE / intervals;
  const times = Array.from({ length: intervals }, (_, index) => [
    start + (index + 0.25) * width,
    start + (index + 0.75) * width,
  ]).flat();
  return [...times, end];
}

/**
 * The values at `getTimes`. Each one remains until the next sample. If there are several
 * in an interval, its two points are the minimum and maximum, so that no excursion is
 * lost. There are no values before `from`.
 */
export function resample(
  samples: readonly Sample[],
  end: number,
  intervals: number,
  from = 0
): (number | null)[] {
  const start = end - TIME_RANGE;
  const width = TIME_RANGE / intervals;
  const values: (number | null)[] = [];

  let next = 0;
  let held: number | null = null;
  while (next < samples.length && samples[next].time <= start) {
    held = samples[next++].value;
  }

  for (let index = 0; index < intervals; index++) {
    const limit = index === intervals - 1 ? end : start + (index + 1) * width;
    let min: number | null = null;
    let max: number | null = null;
    let minFirst = true;
    let empty = true;

    while (next < samples.length && samples[next].time <= limit) {
      const { value } = samples[next++];
      held = value;
      empty = false;
      if (value === null) continue;
      if (min === null || value < min) {
        min = value;
        minFirst = false;
      }
      if (max === null || value > max) {
        max = value;
        minFirst = true;
      }
    }

    if (limit <= from) values.push(null, null);
    else if (empty) values.push(held, held);
    // `minFirst` is true if the maximum was found after the minimum.
    else values.push(...(minFirst ? [min, max] : [max, min]));
  }

  values.push(end <= from ? null : held);
  return values;
}

/** A range of an axis that also has all the values, rounded to multiples of `step`. */
export function getRange(
  [min, max]: readonly [number, number],
  values: readonly (number | null)[],
  step: number
): [number, number] {
  let range: [number, number] = [min, max];
  for (const value of values) {
    if (value === null) continue;
    if (value < range[0]) range = [Math.floor(value / step) * step, range[1]];
    // With some space, so that the line is not over the border.
    if (value >= range[1])
      range = [range[0], (Math.floor(value / step) + 1) * step];
  }
  return range;
}
