/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-27
 *  @Filename: night.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What happens in a night, which goes from noon to noon.

import { APO_LATITUDE, LCO_LATITUDE, LONGITUDES } from 'renderer/tcc';
import { type Body, getAltitude, type Site } from './bodies';

export interface ObservatorySite extends Site {
  timeZone: string;
}

export const SITES: Partial<Record<string, ObservatorySite>> = {
  APO: {
    longitude: LONGITUDES.APO,
    latitude: APO_LATITUDE,
    timeZone: 'America/Denver',
  },
  LCO: {
    longitude: LONGITUDES.LCO,
    latitude: LCO_LATITUDE,
    timeZone: 'America/Santiago',
  },
};

export const TWILIGHTS = [9, 12, 15, 18];
/** The twilight that limits the time that is used to observe. */
const NIGHT_ANGLE = 15;

/**
 * The altitude of the centre of the Sun or the Moon when its upper limb is at the horizon:
 * the refraction (34′) and the radius (16′). As in the almanacs, the horizon is at the
 * altitude of the site.
 */
const HORIZON = -50 / 60;

export const DAY = 86400;
/** Between the altitudes used to look for the events and for the plot, in seconds. */
const STEP = 600;

export interface NightEvent {
  label: string;
  body: Body;
  /** Whether the body goes up. */
  isRising: boolean;
  altitude: number;
  /** UNIX time, in seconds. It is missing if it does not happen in this night. */
  time: number | undefined;
}

export interface Sample {
  time: number;
  sun: number;
  moon: number;
}

export interface Night {
  /** The first noon. The night ends 24 hours later. */
  start: number;
  end: number;
  samples: Sample[];
  /** In order, with those that do not happen at the end. */
  events: NightEvent[];
}

/** The mean solar noon before a time. */
export function getNoon(unixSeconds: number, longitude: number) {
  const noon = DAY / 2 - (longitude / 360) * DAY;
  return Math.floor((unixSeconds - noon) / DAY) * DAY + noon;
}

/** When a body crosses an altitude, to the second. */
function findCrossing(
  event: Omit<NightEvent, 'time'>,
  samples: readonly Sample[],
  site: Site
) {
  const { body, altitude, isRising } = event;
  const isAbove = (value: number) => value >= altitude;
  const index = samples.findIndex(
    (sample, i) =>
      i > 0 &&
      isAbove(sample[body]) === isRising &&
      isAbove(samples[i - 1][body]) !== isRising
  );
  if (index < 0) return undefined;

  let [before, after] = [samples[index - 1].time, samples[index].time];
  while (after - before > 1) {
    const middle = (before + after) / 2;
    if (isAbove(getAltitude(body, middle, site)) === isRising) after = middle;
    else before = middle;
  }
  return after;
}

/** The night that starts at a noon. */
export function getNight(start: number, site: Site): Night {
  const samples = Array.from({ length: DAY / STEP + 1 }, (_, index) => {
    const time = start + index * STEP;
    return {
      time,
      sun: getAltitude('sun', time, site),
      moon: getAltitude('moon', time, site),
    };
  });

  const getEvents = (
    body: Body,
    isRising: boolean,
    names: [string, number][]
  ) =>
    names.map(([label, altitude]) => {
      const event = { label, body, isRising, altitude };
      return { ...event, time: findCrossing(event, samples, site) };
    });
  const events = [
    ...getEvents('sun', false, [
      ['Sunset', HORIZON],
      ...TWILIGHTS.map((angle): [string, number] => [
        `Evening twilight, ${angle}°`,
        -angle,
      ]),
    ]),
    ...getEvents('sun', true, [
      ...TWILIGHTS.toReversed().map((angle): [string, number] => [
        `Morning twilight, ${angle}°`,
        -angle,
      ]),
      ['Sunrise', HORIZON],
    ]),
    ...getEvents('moon', true, [['Moonrise', HORIZON]]),
    ...getEvents('moon', false, [['Moonset', HORIZON]]),
  ].sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity) || 0);

  return { start, end: start + DAY, samples, events };
}

/** The parts of the night, from 0 in daylight to 5 when it is dark. */
export function getDarkness({ start, end, events }: Night) {
  const changes = events.filter(
    ({ body, time }) => body === 'sun' && time !== undefined
  );
  let level = 0;
  return [undefined, ...changes].map((change, index) => {
    if (change) level += change.isRising ? -1 : 1;
    return {
      start: change?.time ?? start,
      end: changes[index]?.time ?? end,
      level,
    };
  });
}

export interface NightLength {
  /** Between the evening and morning twilights at `NIGHT_ANGLE`, in seconds. */
  total: number;
  /** The part of the total with the Moon below the horizon. */
  dark: number;
  /** The part of the total with the Moon above the horizon. */
  bright: number;
}

/** How long the night is, with and without the Moon, if there is one. */
export function getNightLength({
  samples,
  events,
}: Night): NightLength | undefined {
  const [evening, morning] = [false, true].map(
    (isRising) =>
      events.find(
        ({ body, altitude, isRising: rises }) =>
          body === 'sun' && altitude === -NIGHT_ANGLE && rises === isRising
      )?.time
  );
  if (evening === undefined || morning === undefined || morning < evening)
    return undefined;

  let isUp = samples[0].moon >= HORIZON;
  let previous = evening;
  let bright = 0;
  for (const { body, isRising, time } of events) {
    if (body !== 'moon' || time === undefined) continue;
    // Those before or after the night only change whether it is up.
    const change = Math.min(Math.max(time, evening), morning);
    if (isUp) bright += change - previous;
    previous = change;
    isUp = isRising;
  }
  if (isUp) bright += morning - previous;

  const total = morning - evening;
  return { total, dark: total - bright, bright };
}

/** `2h 05m`, or `3d 04h` after two days. */
export function formatDuration(seconds: number) {
  const hours = Math.round(Math.abs(seconds) / 3600);
  if (hours >= 48) {
    const rest = (hours % 24).toString().padStart(2, '0');
    return `${Math.floor(hours / 24)}d ${rest}h`;
  }
  const minutes = Math.round(Math.abs(seconds) / 60);
  const rest = (minutes % 60).toString().padStart(2, '0');
  return `${Math.floor(minutes / 60)}h ${rest}m`;
}

/** The time until an event, which is negative if it has already happened. */
export function formatTimeLeft(seconds: number) {
  return `${seconds < 0 ? '-' : '+'}${formatDuration(seconds)}`;
}

/** `hh:mm` in UTC, rounded to the minute. */
export function formatUtc(unixSeconds: number) {
  const minutes = Math.round(unixSeconds / 60);
  return new Date(minutes * 60_000).toISOString().slice(11, 16);
}

/** The date and time at the observatory, and the name of its time zone. */
export function getLocal(unixSeconds: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  }).formatToParts(unixSeconds * 1000);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}:${get('second')}`,
    zone: get('timeZoneName'),
  };
}

/** `hh:mm` at the observatory, rounded to the minute. */
export function formatLocal(unixSeconds: number, timeZone: string) {
  const rounded = Math.round(unixSeconds / 60) * 60;
  return getLocal(rounded, timeZone).time.slice(0, 5);
}
