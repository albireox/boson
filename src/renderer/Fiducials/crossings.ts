/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: crossings.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The fiducials crossed by the axes at APO. When an axis crosses one the MCP compares the
// encoder with the position in its table (see `src/fiducials.c` in the MCP).

import type { Keyword } from 'renderer/api';
import { getFlag, getNumber } from 'renderer/keywords';

export type AxisId = 'az' | 'alt' | 'rot';

export interface Axis {
  id: AxisId;
  title: string;
  label: string;
  /** Size of a tick of the encoder, in arcsec. See `src/axis.h` in the MCP. */
  tick: number;
}

/** In the order of the keywords that have a value for each axis. */
export const AXES: Axis[] = [
  { id: 'az', title: 'Azimuth', label: 'Az', tick: 0.0140167 },
  { id: 'alt', title: 'Altitude', label: 'Alt', tick: 0.014 },
  { id: 'rot', title: 'Rotator', label: 'Rot', tick: 0.0213158 },
];

/** Sent instead of the change if the fiducial had not been crossed before. */
const NOT_CROSSED = 99999;
/** For a bad fiducial in azimuth the MCP sends the position in ticks. */
const MAX_POSITION = 1000;

/** What the MCP did with the error. */
export type Result =
  /** Added to the encoder. */
  | 'corrected'
  /** The corrections are only active during the slews. */
  | 'notCorrected'
  /** Over the limit, so the MCP does not correct it. */
  | 'tooLarge'
  /** The MCP could not identify the fiducial. */
  | 'bad'
  | 'unknown';

export interface Crossing {
  /** Increases with time, also between the axes. */
  id: number;
  axis: AxisId;
  /** UNIX time, in milliseconds. */
  date: number;
  /** The number of the fiducial. */
  index: number;
  /** In degrees. */
  position?: number;
  /** Difference between the encoder and the table, in ticks. */
  error?: number;
  /** Difference with the previous time that this fiducial was crossed, in ticks. */
  change?: number;
  result: Result;
}

interface Options {
  /** The largest error that the MCP corrects, in ticks. */
  limit: number | undefined;
  /**
   * When boson connected. The corrections may have been turned on or off without boson
   * knowing it between the values received before and after that.
   */
  connectedAt: number | null;
}

/**
 * The crossings of an axis, oldest first. The arguments are all the values received of
 * `<axis>FiducialCrossing`, `<axis>BadFiducial`, and `<axis>MsOn`.
 */
export function getCrossings(
  axis: AxisId,
  crossed: readonly Keyword[],
  bad: readonly Keyword[],
  msOn: readonly Keyword[],
  { limit, connectedAt }: Options
): Crossing[] {
  const events = [
    ...crossed.map((keyword) => ({ type: 'crossed' as const, keyword })),
    ...bad.map((keyword) => ({ type: 'bad' as const, keyword })),
    ...msOn.map((keyword) => ({ type: 'msOn' as const, keyword })),
  ].sort((a, b) => a.keyword.id - b.keyword.id);

  const crossings: Crossing[] = [];
  let correcting: { isOn: boolean | undefined; date: number } | null = null;
  // The last one, if its error can still be corrected.
  let pending: Crossing | null = null;

  for (const { type, keyword } of events) {
    const { id, date } = keyword;
    if (type === 'msOn') {
      correcting = { isOn: getFlag(keyword), date };
      // The MCP then also applies the error of the last fiducial.
      if (correcting.isOn && pending) pending.result = 'corrected';
      if (correcting.isOn) pending = null;
      continue;
    }

    const index = getNumber(keyword);
    if (index === undefined) continue;
    const position = getNumber(keyword, 1);
    if (type === 'bad') {
      const isValid =
        position !== undefined && Math.abs(position) < MAX_POSITION;
      crossings.push({
        id,
        axis,
        date,
        index,
        position: isValid ? position : undefined,
        result: 'bad',
      });
      continue;
    }

    const change = getNumber(keyword, 2);
    const error = getNumber(keyword, 3);
    const isOutdated =
      connectedAt !== null &&
      correcting !== null &&
      correcting.date < connectedAt &&
      date >= connectedAt;
    const isOn = isOutdated ? undefined : correcting?.isOn;
    const crossing: Crossing = {
      id,
      axis,
      date,
      index,
      position,
      error,
      change: change === NOT_CROSSED ? undefined : change,
      result: getResult(error, limit, isOn),
    };
    crossings.push(crossing);
    pending = crossing.result === 'notCorrected' ? crossing : null;
  }
  return crossings;
}

function getResult(
  error: number | undefined,
  limit: number | undefined,
  isOn: boolean | undefined
): Result {
  if (error === undefined) return 'unknown';
  if (limit !== undefined && Math.abs(error) >= limit) return 'tooLarge';
  if (isOn === false) return 'notCorrected';
  return isOn && limit !== undefined ? 'corrected' : 'unknown';
}

export function isProblem(result: Result) {
  return result === 'tooLarge' || result === 'bad';
}

/** The numbers have a sign, since it is a difference. */
export function formatTicks(ticks: number | undefined) {
  if (ticks === undefined) return '-';
  return `${ticks > 0 ? '+' : ''}${ticks}`;
}

export function formatArcsec(ticks: number, { tick }: Axis) {
  const arcsec = (ticks * tick).toFixed(2);
  return `${ticks > 0 ? '+' : ''}${arcsec}″`;
}

export function formatPosition(position: number | undefined) {
  return position === undefined ? '-' : `${position.toFixed(2)}°`;
}

/** The UTC time. */
export function formatTime(date: number) {
  return new Date(date).toISOString().slice(11, 19);
}

/** Until these errors, in ticks, all the plots have the same scale. */
const MIN_ERROR = 50;

/** The limits of the axis with the errors. Zero is always in the middle. */
export function getErrorRange(
  crossings: readonly Crossing[]
): [number, number] {
  const errors = crossings.map(({ error }) => Math.abs(error ?? 0));
  const max = errors.reduce((a, b) => Math.max(a, b), MIN_ERROR) * 1.15;
  return [-max, max];
}

const HOUR = 3600 * 1000;
const MIN_TIME_RANGE = HOUR / 6;
const MAX_TIME_RANGE = 12 * HOUR;

/** The limits of the axis with the times, which is the same one in all the plots. */
export function getTimeRange(
  crossings: readonly Crossing[],
  now: number
): [number, number] {
  const dates = crossings.map(({ date }) => date);
  const first = dates.reduce((a, b) => Math.min(a, b), now - MIN_TIME_RANGE);
  // `now` is only updated from time to time.
  const last = dates.reduce((a, b) => Math.max(a, b), now);
  return [Math.max(first, last - MAX_TIME_RANGE), last];
}

const MIN_POSITION_RANGE = 10;

/** The limits of the axis with the positions, in degrees. */
export function getPositionRange(
  positions: readonly (number | undefined)[]
): [number, number] {
  const known = positions.filter((position) => position !== undefined);
  if (known.length === 0) return [0, 90];
  const min = known.reduce((a, b) => Math.min(a, b));
  const max = known.reduce((a, b) => Math.max(a, b));
  const margin = Math.max(
    (max - min) * 0.04,
    (MIN_POSITION_RANGE - (max - min)) / 2
  );
  return [min - margin, max + margin];
}
