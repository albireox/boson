/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: calculator.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The time and the position in the sky of an observation. As in the slew window, it is only
// good to some hundredths of a degree, and does not include the refraction.

import { getAltAz } from 'renderer/Ephemeris/bodies';
import type { Night, ObservatorySite } from 'renderer/Ephemeris/night';
import {
  isSexagesimal,
  parseNumber,
  parseSexagesimal,
} from 'renderer/Slew/angles';
import { getHorizontal, type Position } from 'renderer/Slew/horizontal';
import { cosd, lmst, sind, wrapCentred } from 'renderer/tcc';

/** From when the minutes are counted. */
export type Start = 'now' | 'utc' | 'lmst';

/** The result of reading a field. Both are missing if it is empty. */
export interface Parsed {
  value?: number;
  error?: string;
}

const DAY = 86400;
/** In seconds of UTC. */
const SIDEREAL_DAY = 86164.0905;
const MAX_MINUTES = 1440;

/** The right ascension as the user wrote it. */
export interface RaInput {
  text: string;
  /** Whether it is in hours or in degrees, also if it is a decimal number. */
  isHours: boolean;
}

/**
 * Changes the text of the right ascension. As in the slew window, it changes to hours when
 * the user starts to write a sexagesimal value, but it can be changed back to degrees.
 */
export function changeRa(current: RaInput, text: string): RaInput {
  const isSexagesimalHours = (value: string) =>
    isSexagesimal(value) && !/[d°]/i.test(value);
  const startsHours =
    isSexagesimalHours(text) && !isSexagesimalHours(current.text);
  return { text, isHours: current.isHours || startsHours };
}

/** Reads the right ascension. The result is in degrees. */
export function parseRa({ text, isHours }: RaInput): Parsed {
  if (text.trim() === '') return {};
  // The units in the text cannot be other than those selected.
  const hasOtherUnits = (isHours ? /[d°]/i : /h/i).test(text);
  const value = hasOtherUnits ? undefined : parseSexagesimal(text);
  if (value === undefined) return { error: 'Not a valid angle' };
  const degrees = isHours ? value * 15 : value;
  return degrees >= 0 && degrees <= 360
    ? { value: degrees }
    : { error: `Must be between 0 and ${isHours ? '24 h' : '360°'}` };
}

/** Reads the declination, in degrees. */
export function parseDec(text: string): Parsed {
  if (text.trim() === '') return {};
  const value = /h/i.test(text) ? undefined : parseSexagesimal(text);
  if (value === undefined) return { error: 'Not a valid angle' };
  return Math.abs(value) <= 90
    ? { value }
    : { error: 'Must be between -90° and 90°' };
}

export function parseMinutes(text: string): Parsed {
  // Without it, the same as zero.
  if (text.trim() === '') return { value: 0 };
  const value = parseNumber(text);
  if (value === undefined) return { error: 'Not a valid number' };
  return value >= 0 && value <= MAX_MINUTES
    ? { value }
    : { error: `Must be between 0 and ${MAX_MINUTES}` };
}

/**
 * The UNIX time of a UTC or sidereal time, `hh:mm` or `hh:mm:ss`. There is one each day,
 * so it is the closest to now.
 */
export function parseStart(
  start: Start,
  text: string,
  now: number,
  longitude: number
): Parsed {
  if (start === 'now') return { value: now };
  if (text.trim() === '') return {};
  const hours =
    isSexagesimal(text) && !/[d°]/i.test(text)
      ? parseSexagesimal(text)
      : undefined;
  if (hours === undefined || hours < 0 || hours >= 24) {
    return { error: 'Must be a time, hh:mm:ss' };
  }
  const isUtc = start === 'utc';
  const current = isUtc ? ((now % DAY) / DAY) * 360 : lmst(now, longitude);
  const difference = wrapCentred(hours * 15 - current) / 360;
  return { value: now + difference * (isUtc ? DAY : SIDEREAL_DAY) };
}

/** The angle between two positions given by their altitude and azimuth. */
export function getSeparation(
  a: { alt: number; az: number },
  b: { alt: number; az: number }
) {
  const haversine =
    sind((a.alt - b.alt) / 2) ** 2 +
    cosd(a.alt) * cosd(b.alt) * sind((a.az - b.az) / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(haversine))) * 180) / Math.PI;
}

const getSky = (target: Position, observatory: string, time: number) =>
  getHorizontal('icrs', target, 2000, observatory, time);

/** Where a target is, in ICRS, and how far from the Moon. */
export function getObservation(
  target: Position,
  observatory: string,
  site: ObservatorySite,
  time: number
) {
  const sky = getSky(target, observatory, time);
  return {
    ...sky,
    moonDistance: getSeparation(sky, getAltAz('moon', time, site)),
  };
}

/** The altitudes of a target in the samples of a night. */
export const getAltitudes = (
  target: Position,
  observatory: string,
  { samples }: Night
) => samples.map(({ time }) => getSky(target, observatory, time).alt);

/** Why it cannot be observed. */
export function getAltitudeWarning(alt: number, limit: number | undefined) {
  if (alt < 0) return 'Below the horizon';
  return limit !== undefined && alt < limit
    ? `Below the altitude limit, ${limit}°`
    : undefined;
}
