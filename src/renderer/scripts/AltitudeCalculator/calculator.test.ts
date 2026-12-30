/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: calculator.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { getNight, getNoon, SITES } from 'renderer/Ephemeris/night';
import { lmst } from 'renderer/tcc';
import { describe, expect, it } from 'vite-plus/test';
import {
  changeRa,
  getAltitudes,
  getAltitudeWarning,
  getObservation,
  getSeparation,
  parseDec,
  parseMinutes,
  parseRa,
  parseStart,
} from './calculator';

const toUnix = (date: string) => Date.parse(`${date}Z`) / 1000;

const APO = SITES.APO!;

describe('getObservation', () => {
  // Calculated with astropy 7, without refraction: the altitude, the azimuth from the south
  // to the east, the distance to the Moon, and the LMST.
  it.each([
    ['APO', '2026-12-28T06:00:00', 45, 20, 55.971, 282.882, 106.904, 80.9052],
    [
      'APO',
      '2026-12-28T06:00:00',
      157.5,
      -30.25,
      -6.292,
      57.704,
      38.623,
      80.9052,
    ],
    ['APO', '2027-03-15T04:30:00', 45, 20, 11.65, 253.456, 28.477, 134.2381],
    [
      'LCO',
      '2026-12-28T06:00:00',
      157.5,
      -30.25,
      53.889,
      77.222,
      39.703,
      116.0334,
    ],
    ['LCO', '2027-03-15T04:30:00', 45, 20, -38.737, 266.614, 28.426, 169.3663],
    [
      'LCO',
      '2027-03-15T04:30:00',
      157.5,
      -30.25,
      79.881,
      280.669,
      97.8,
      169.3663,
    ],
  ])(
    'agrees with astropy at %s in %s for %d, %d',
    (observatory, date, ra, dec, alt, az, moon, sidereal) => {
      const site = SITES[observatory]!;
      const time = toUnix(date);
      const result = getObservation([ra, dec], observatory, site, time);
      expect(Math.abs(result.alt - alt)).toBeLessThan(0.03);
      expect(Math.abs(result.az - az)).toBeLessThan(0.1);
      expect(Math.abs(result.moonDistance - moon)).toBeLessThan(0.1);
      expect(lmst(time, site.longitude)).toBeCloseTo(sidereal, 2);
    }
  );
});

describe('getAltitudes', () => {
  it('has the altitude in each sample', () => {
    const night = getNight(
      getNoon(toUnix('2026-12-28T06:00:00'), APO.longitude),
      APO
    );
    const altitudes = getAltitudes([45, 20], 'APO', night);
    expect(altitudes).toHaveLength(night.samples.length);
    // It crosses the meridian.
    expect(Math.max(...altitudes)).toBeCloseTo(90 - APO.latitude + 20.1, 1);
  });
});

describe('getSeparation', () => {
  it('is the angle between two positions', () => {
    expect(getSeparation({ alt: 0, az: 350 }, { alt: 0, az: 20 })).toBeCloseTo(
      30
    );
    expect(getSeparation({ alt: 80, az: 0 }, { alt: 80, az: 180 })).toBeCloseTo(
      20
    );
    expect(getSeparation({ alt: -90, az: 0 }, { alt: 90, az: 0 })).toBeCloseTo(
      180
    );
  });
});

describe('parseRa', () => {
  const parse = (text: string, isHours: boolean) => parseRa({ text, isHours });

  it('is in hours or degrees, decimal or not', () => {
    expect(parse('3.5', true).value).toBe(52.5);
    expect(parse('3.5', false).value).toBe(3.5);
    expect(parse('03:30:00', true).value).toBe(52.5);
    expect(parse('3h 30m 0s', true).value).toBe(52.5);
    expect(parse('03:30:00', false).value).toBe(3.5);
    expect(parse('45°30′00″', false).value).toBe(45.5);
    expect(parse('', true)).toEqual({});
  });

  it('checks the limits', () => {
    expect(parse('24:00:01', true).error).toBe('Must be between 0 and 24 h');
    expect(parse('45', true).error).toBe('Must be between 0 and 24 h');
    expect(parse('361', false).error).toBe('Must be between 0 and 360°');
    expect(parse('-1', false).error).toBeDefined();
  });

  it('rejects other units', () => {
    for (const [text, isHours] of [
      ['a', true],
      ['3h30m', false],
      ['3°30′', true],
    ] as const) {
      expect(parse(text, isHours).error).toBe('Not a valid angle');
    }
  });
});

describe('changeRa', () => {
  it('changes to hours when a sexagesimal value starts', () => {
    const degrees = { text: '10', isHours: false };
    expect(changeRa(degrees, '10:').isHours).toBe(true);
    expect(changeRa(degrees, '10h').isHours).toBe(true);
    expect(changeRa(degrees, '10.5').isHours).toBe(false);
    expect(changeRa(degrees, '10d 30m').isHours).toBe(false);
  });

  it('keeps what the user selected', () => {
    const degrees = { text: '10:3', isHours: false };
    expect(changeRa(degrees, '10:30').isHours).toBe(false);
    expect(changeRa({ text: '1', isHours: true }, '10.5').isHours).toBe(true);
  });
});

describe('parseDec', () => {
  it('is always in degrees', () => {
    expect(parseDec('-00:30:00').value).toBe(-0.5);
    expect(parseDec('20.5').value).toBe(20.5);
    expect(parseDec('90:00:01').error).toBeDefined();
    expect(parseDec('10h').error).toBe('Not a valid angle');
    expect(parseDec(' ')).toEqual({});
  });
});

describe('parseMinutes', () => {
  it('goes from 0 to one day', () => {
    expect(parseMinutes('25.5').value).toBe(25.5);
    expect(parseMinutes('').value).toBe(0);
    expect(parseMinutes('-1').error).toBeDefined();
    expect(parseMinutes('1441').error).toBeDefined();
    expect(parseMinutes('a').error).toBe('Not a valid number');
  });
});

describe('parseStart', () => {
  const now = toUnix('2026-12-28T23:00:00');
  const parse = (start: 'now' | 'utc' | 'lmst', text: string) =>
    parseStart(start, text, now, APO.longitude);

  it('is the closest time', () => {
    expect(parse('now', '').value).toBe(now);
    expect(parse('utc', '01:30').value).toBeCloseTo(
      toUnix('2026-12-29T01:30:00'),
      3
    );
    expect(parse('utc', '22:00:30').value).toBeCloseTo(
      toUnix('2026-12-28T22:00:30'),
      3
    );
  });

  it('finds the sidereal time', () => {
    for (const hours of [0, 5, 12, 23]) {
      const { value } = parse('lmst', `${hours}:30:00`);
      expect(Math.abs(value! - now)).toBeLessThanOrEqual(43200);
      expect(lmst(value!, APO.longitude)).toBeCloseTo((hours + 0.5) * 15, 3);
    }
  });

  it('only accepts times', () => {
    expect(parse('utc', '')).toEqual({});
    for (const text of ['24:00', '-1:00', '5', '5°30′', 'a']) {
      expect(parse('utc', text).error).toBeDefined();
    }
  });
});

describe('getAltitudeWarning', () => {
  it('knows the horizon and the limit of the telescope', () => {
    expect(getAltitudeWarning(-1, 6)).toContain('horizon');
    expect(getAltitudeWarning(5, 6)).toContain('limit, 6°');
    expect(getAltitudeWarning(5, undefined)).toBeUndefined();
    expect(getAltitudeWarning(6, 6)).toBeUndefined();
  });
});
