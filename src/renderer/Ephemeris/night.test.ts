/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-27
 *  @Filename: night.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { getAltitude, getMoonPhase } from './bodies';
import {
  formatDuration,
  formatLocal,
  formatTimeLeft,
  formatUtc,
  getDarkness,
  getLocal,
  getNight,
  getNightLength,
  getNoon,
  SITES,
} from './night';

const APO = SITES.APO!;
const LCO = SITES.LCO!;

const toUnix = (date: string) => Date.parse(`${date}Z`) / 1000;

/** The night that starts on a date. */
const get = (site: typeof APO, date: string) =>
  getNight(getNoon(toUnix(`${date}T20:00:00`), site.longitude), site);

// Calculated with astropy 7, with the horizon at -50′ and without refraction. The times
// are the sunset, the evening twilights (9, 12, 15, and 18°), the morning ones, the
// sunrise, the moonrise, and the moonset.
const ASTROPY: [string, string, string[]][] = [
  [
    'APO',
    '2026-12-27',
    [
      '12-28T00:04:39 12-28T00:47:26 12-28T01:02:44 12-28T01:17:51 12-28T01:32:49',
      '12-28T12:36:30 12-28T12:51:28 12-28T13:06:35 12-28T13:21:53 12-28T14:04:39',
      '12-28T04:34:45 12-28T17:37:00',
    ],
  ],
  [
    'APO',
    '2027-09-02',
    [
      '09-03T01:26:48 09-03T02:06:34 09-03T02:21:26 09-03T02:36:28 09-03T02:51:44',
      '09-03T11:14:14 09-03T11:29:30 09-03T11:44:33 09-03T11:59:25 09-03T12:39:13',
      '09-03T15:56:31 09-03T02:30:24',
    ],
  ],
  [
    'LCO',
    '2026-12-27',
    [
      '12-27T23:43:33 12-28T00:26:47 12-28T00:43:24 12-28T01:00:32 12-28T01:18:19',
      '12-28T08:10:00 12-28T08:27:48 12-28T08:44:56 12-28T09:01:32 12-28T09:44:46',
      '12-28T02:55:57 12-28T14:41:56',
    ],
  ],
  [
    'LCO',
    '2027-03-14',
    [
      '03-14T23:00:52 03-14T23:38:22 03-14T23:52:14 03-15T00:06:10 03-15T00:20:12',
      '03-15T09:23:48 03-15T09:37:50 03-15T09:51:47 03-15T10:05:40 03-15T10:43:12',
      '03-14T16:56:07 03-15T03:06:57',
    ],
  ],
];

const LABELS = [
  'Sunset',
  ...[9, 12, 15, 18].map((angle) => `Evening twilight, ${angle}°`),
  ...[18, 15, 12, 9].map((angle) => `Morning twilight, ${angle}°`),
  'Sunrise',
  'Moonrise',
  'Moonset',
];

describe('getNight', () => {
  it.each(ASTROPY)('agrees with astropy at %s in %s', (name, date, lines) => {
    const { events } = get(SITES[name]!, date);
    const expected = lines.flatMap((line) => line.split(' '));
    expect(events).toHaveLength(LABELS.length);
    LABELS.forEach((label, index) => {
      const event = events.find((item) => item.label === label);
      const time = toUnix(`${date.slice(0, 5)}${expected[index]}`);
      expect(Math.abs(event!.time! - time), label).toBeLessThan(20);
    });
  });

  it('has the events in order', () => {
    const labels = get(APO, '2026-12-27').events.map(({ label }) => label);
    expect(labels[0]).toBe('Sunset');
    expect(labels[5]).toBe('Moonrise');
    expect(labels.at(-1)).toBe('Moonset');
  });

  it('has the events that do not happen at the end', () => {
    // The Moon rises 50 minutes later each day, so in some nights it does not.
    const { events } = get(APO, '2026-06-21');
    expect(events.at(-1)).toMatchObject({ label: 'Moonrise', time: undefined });
    expect(events.at(-2)?.time).toBeDefined();
  });
});

describe('getNoon', () => {
  it('is the last one', () => {
    const noon = toUnix('2026-12-27T19:03:16');
    expect(Math.abs(getNoon(noon + 60, APO.longitude) - noon)).toBeLessThan(2);
    expect(
      Math.abs(getNoon(noon - 60, APO.longitude) - noon + 86400)
    ).toBeLessThan(2);
  });
});

describe('getAltitude', () => {
  it('agrees with astropy', () => {
    const time = getNoon(toUnix('2026-12-27T20:00:00'), APO.longitude) + 43200;
    expect(getAltitude('sun', time, APO)).toBeCloseTo(-80.491, 1);
    expect(getAltitude('moon', time, APO)).toBeCloseTo(28.976, 1);
  });
});

describe('getMoonPhase', () => {
  it('knows the main phases', () => {
    // Those of 2026 in the almanacs.
    expect(getMoonPhase(toUnix('2026-08-12T17:37:00'))).toMatchObject({
      name: 'New',
      illumination: expect.closeTo(0, 2),
    });
    expect(getMoonPhase(toUnix('2026-08-28T04:18:00'))).toMatchObject({
      name: 'Full',
      illumination: expect.closeTo(1, 2),
    });
    expect(getMoonPhase(toUnix('2026-08-17T00:00:00')).name).toBe(
      'Waxing crescent'
    );
    expect(getMoonPhase(toUnix('2026-09-01T00:00:00')).name).toBe(
      'Waning gibbous'
    );
  });
});

describe('getDarkness', () => {
  it('goes from the day to the night and back', () => {
    const night = get(APO, '2026-12-27');
    const parts = getDarkness(night);
    expect(parts.map(({ level }) => level)).toEqual([
      0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0,
    ]);
    expect(parts[0].start).toBe(night.start);
    expect(parts.at(-1)?.end).toBe(night.end);
    parts.slice(1).forEach((part, index) => {
      expect(part.start).toBe(parts[index].end);
    });
  });
});

describe('getNightLength', () => {
  // From the times of astropy above, between the twilights at 15°.
  it.each([
    ['the Moon rises', 'APO', '2026-12-27', ['11h 34m', '3h 17m', '8h 17m']],
    ['the Moon rises', 'LCO', '2026-12-27', ['7h 27m', '1h 55m', '5h 32m']],
    ['the Moon sets', 'LCO', '2027-03-14', ['9h 32m', '6h 31m', '3h 01m']],
    ['it sets before', 'APO', '2027-09-02', ['8h 53m', '8h 53m', '0h 00m']],
  ])('knows how long it is dark if %s at %s in %s', (_, name, date, text) => {
    const { total, dark, bright } = getNightLength(get(SITES[name]!, date))!;
    expect([total, dark, bright].map(formatDuration)).toEqual(text);
  });

  it('is all bright with the full Moon', () => {
    const { total, dark, bright } = getNightLength(get(APO, '2026-12-23'))!;
    expect(dark).toBe(0);
    expect(bright).toBe(total);
  });

  it('does not need the Moon to rise or set', () => {
    const night = get(APO, '2026-12-27');
    const events = night.events.filter(({ body }) => body === 'sun');
    expect(getNightLength({ ...night, events })?.bright).toBe(0);
    const samples = night.samples.map((sample) => ({ ...sample, moon: 10 }));
    expect(getNightLength({ ...night, events, samples })?.dark).toBe(0);
  });

  it('is missing without the twilights', () => {
    const night = get(APO, '2026-12-27');
    expect(getNightLength({ ...night, events: [] })).toBeUndefined();
  });
});

describe('formats', () => {
  it('writes the times', () => {
    const time = toUnix('2026-12-28T01:02:44');
    expect(formatUtc(time)).toBe('01:03');
    expect(formatLocal(time, APO.timeZone)).toBe('18:03');
    expect(formatLocal(time, LCO.timeZone)).toBe('22:03');
    expect(getLocal(time, APO.timeZone)).toEqual({
      date: '2026-12-27',
      time: '18:02:44',
      zone: 'MST',
    });
    // The hour at midnight is not 24.
    expect(getLocal(toUnix('2026-07-01T06:00:00'), APO.timeZone)).toMatchObject(
      { date: '2026-07-01', time: '00:00:00', zone: 'MDT' }
    );
  });

  it('writes the time left', () => {
    expect(formatTimeLeft(7500)).toBe('+2h 05m');
    expect(formatTimeLeft(-3599)).toBe('-1h 00m');
    expect(formatTimeLeft(47 * 3600)).toBe('+47h 00m');
    expect(formatTimeLeft(-(3 * 86400 + 4 * 3600))).toBe('-3d 04h');
  });
});
