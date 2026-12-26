/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: iterations.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getNumber } from 'renderer/keywords';

/** An exposure processed by the guider. The angles are in arcsec. */
export interface Iteration {
  /** `cherno.astrometry_fit`, which is sent for all of them. */
  fit: Keyword;
  /** UNIX time, in milliseconds. */
  date: number;
  exposure?: number;
  /**
   * Increases each time that a different configuration is loaded. It is zero before the
   * first one that is known.
   */
  field: number;
  /** Difference between the expected and measured positions of the stars. */
  guideRms?: number;
  /** The one that remains after fitting the offsets, rotation, and scale. */
  fitRms?: number;
  /** The same for each camera. */
  cameraRms: (number | undefined)[];
  measured: Offsets;
  /** Not known if the guider stopped, or boson disconnected, before correcting. */
  applied?: Offsets;
  scale?: number;
}

export interface Offsets {
  ra?: number;
  dec?: number;
  rot?: number;
}

/** All the values received of each keyword, oldest first. */
interface History {
  fits: readonly Keyword[];
  guideRms: readonly Keyword[];
  fitRms: readonly Keyword[];
  corrections: readonly Keyword[];
  /** `jaeger.configuration_loaded`. */
  configurations: readonly Keyword[];
}

const NUM_CAMERAS = 6;

/** The guider sends -999 for what it could not measure. */
function getMeasurement(keyword: Keyword | undefined, index: number) {
  const value = getNumber(keyword, index);
  return value === -999 ? undefined : value;
}

/**
 * Joins the keywords of each iteration. The guider sends first the RMS, if there is a
 * solution, then the fit, and finally the correction (see `update_ast_solution` and
 * `correct` in `cherno/guider.py`). Not all of them have the number of the exposure, so
 * they are joined by their order.
 */
export function getIterations(history: History): Iteration[] {
  const events = [
    ...history.fits.map((keyword) => ({ type: 'fit' as const, keyword })),
    ...history.guideRms.map((keyword) => ({ type: 'rms' as const, keyword })),
    ...history.fitRms.map((keyword) => ({ type: 'fitRms' as const, keyword })),
    ...history.corrections.map((keyword) => ({
      type: 'correction' as const,
      keyword,
    })),
    ...history.configurations.map((keyword) => ({
      type: 'configuration' as const,
      keyword,
    })),
  ].sort((a, b) => a.keyword.id - b.keyword.id);

  const iterations: Iteration[] = [];
  let guideRms: Keyword | undefined;
  let fitRms: Keyword | undefined;
  /** The one waiting for its correction. */
  let pending: Iteration | undefined;
  let field = 0;
  let configuration: number | undefined;

  for (const { type, keyword } of events) {
    switch (type) {
      case 'configuration': {
        // jaeger repeats it, and sends -999 if there is none.
        const id = getMeasurement(keyword, 0);
        if (id !== undefined && id !== configuration) {
          configuration = id;
          field += 1;
        }
        break;
      }
      case 'rms':
        guideRms = keyword;
        fitRms = undefined;
        pending = undefined;
        break;
      case 'fitRms':
        fitRms = keyword;
        break;
      case 'fit': {
        const exposure = getNumber(keyword);
        // It can be from other exposure if boson was disconnected.
        const isSame = getNumber(guideRms) === exposure;
        const rms = isSame ? fitRms : undefined;
        pending = {
          fit: keyword,
          date: keyword.date,
          exposure,
          field,
          guideRms: getMeasurement(isSame ? guideRms : undefined, 3),
          fitRms: getMeasurement(rms, 0),
          cameraRms: Array.from({ length: NUM_CAMERAS }, (_, index) =>
            getMeasurement(rms, 2 * index + 1)
          ),
          measured: getOffsets(keyword, 7),
          scale: getMeasurement(keyword, 10),
        };
        iterations.push(pending);
        guideRms = undefined;
        fitRms = undefined;
        break;
      }
      case 'correction':
        if (pending) pending.applied = getOffsets(keyword, 0);
        pending = undefined;
        break;
    }
  }
  return iterations;
}

function getOffsets(keyword: Keyword, start: number): Offsets {
  return {
    ra: getMeasurement(keyword, start),
    dec: getMeasurement(keyword, start + 1),
    rot: getMeasurement(keyword, start + 2),
  };
}

export function getMedian(values: readonly (number | undefined)[]) {
  return getQuantile(values, 0.5);
}

function getQuantile(values: readonly (number | undefined)[], q: number) {
  const known = values.filter((value) => value !== undefined);
  if (known.length === 0) return undefined;
  known.sort((a, b) => a - b);
  const position = (known.length - 1) * q;
  const low = known[Math.floor(position)];
  const high = known[Math.ceil(position)];
  return low + (high - low) * (position % 1);
}

export interface FieldMedian {
  field: number;
  median: number;
  start: number;
  end: number;
}

/** The median of the RMS in each field, and when it was observed. */
export function getFieldMedians(
  iterations: readonly Iteration[]
): FieldMedian[] {
  const fields = new Map<number, Iteration[]>();
  for (const iteration of iterations) {
    const items = fields.get(iteration.field);
    if (items) items.push(iteration);
    else fields.set(iteration.field, [iteration]);
  }
  return Array.from(fields, ([field, items]) => ({
    field,
    median: getMedian(items.map(({ guideRms }) => guideRms)),
    start: items[0].date,
    end: items[items.length - 1].date,
  })).filter((item): item is FieldMedian => item.median !== undefined);
}

export type Range = [number, number];

interface RangeOptions {
  /** The minimum distance from the centre to the limits. */
  minimum: number;
  /** The value in the centre, or `null` for the median. */
  centre?: number | null;
  /** For values that are always positive. The range starts at zero. */
  isPositive?: boolean;
}

/**
 * The limits of a plot for the usual values. When a field is acquired, or if an exposure
 * is wrong, there are some that are much larger, and with them the rest could not be
 * seen. They are only included if they are not too far.
 */
export function getRange(
  values: readonly (number | undefined)[],
  { minimum, centre = 0, isPositive = false }: RangeOptions
): Range {
  const middle = centre ?? getMedian(values) ?? 0;
  const distances = values.map((value) =>
    value === undefined ? undefined : Math.abs(value - middle)
  );
  const usual = getQuantile(distances, 0.95) ?? 0;
  const largest = getQuantile(distances, 1) ?? 0;
  const limit =
    1.1 * Math.max(minimum, largest <= 2 * usual ? largest : 1.3 * usual);
  return isPositive ? [0, limit] : [middle - limit, middle + limit];
}

export const TIME_RANGES = { '1': '1 h', '3': '3 h', all: 'All' };
export type TimeRange = keyof typeof TIME_RANGES;

const HOUR = 3600 * 1000;
const MIN_TIME = HOUR / 6;
/** A night, since boson can be open for several days. */
const MAX_TIME = 14 * HOUR;

/** The limits of the axis with the times, which is the same one in all the plots. */
export function getTimeLimits(
  iterations: readonly Iteration[],
  range: TimeRange,
  now: number
): Range {
  // `now` is only updated from time to time.
  const end = Math.max(now, iterations.at(-1)?.date ?? now);
  if (range !== 'all') return [end - Number(range) * HOUR, end];
  const first = iterations.find(({ date }) => date >= end - MAX_TIME);
  return [Math.min(first?.date ?? end, end - MIN_TIME), end];
}

/** Longer than between two iterations, even if they are slow. */
const MAX_GAP = 3 * 60 * 1000;

/** Whether the guider was stopped, or changed to other field, between two iterations. */
export function hasGap(previous: Iteration, next: Iteration) {
  return previous.field !== next.field || next.date - previous.date > MAX_GAP;
}
