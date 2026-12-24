/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: convert.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  airmass,
  hourAngle,
  APO_LATITUDE,
  lmst,
  LONGITUDES,
  rotate,
  toDMS,
  toHMS,
  toShortHMS,
  toSJD,
  toTAI,
} from './convert';

describe('sexagesimal', () => {
  it.each([
    [0, '00:00:0.00', '00:00:00', '00:00:0.00'],
    [83.633, '05:34:31.92', '05:34:32', '83:37:58.80'],
    [-83.633, '-05:34:31.92', '-05:34:32', '-83:37:58.80'],
    [359.99999, '23:59:60.00', '23:59:60', '359:59:59.96'],
    [15.0208333, '01:00:5.00', '01:00:05', '15:01:15.00'],
  ])('formats %d', (value, hms, short, dms) => {
    expect(toHMS(value)).toBe(hms);
    expect(toShortHMS(value)).toBe(short);
    expect(toDMS(value)).toBe(dms);
  });
});

describe('astronomy', () => {
  it.each([
    [121, 35, -70.1260743339754],
    [200, 70, 10.751705907150551],
    [45, 10, -53.09076152609265],
    [359, 45, 0.7234667842465115],
  ])('computes the hour angle at az=%d alt=%d', (az, alt, expected) => {
    expect(hourAngle(az, alt, APO_LATITUDE)).toBeCloseTo(expected, 10);
  });

  it('does not have an hour angle at the pole', () => {
    expect(hourAngle(180, APO_LATITUDE, APO_LATITUDE)).toBeNaN();
  });

  it.each([
    [0, 13.332956789347003],
    [10, 5.597910510253266],
    [45, 1.4129103444656463],
    [90, 1],
  ])('computes the airmass at %d', (alt, expected) => {
    expect(airmass(alt)).toBeCloseTo(expected, 12);
  });

  it('computes the times', () => {
    expect(toTAI(1798131600)).toBe('2026-12-24 17:00:37');
    expect(toSJD(1798131600)).toBe(61399);
    expect(lmst(1798131600, LONGITUDES.APO)).toBeCloseTo(242.41485939888764, 8);
    expect(lmst(1798131600, LONGITUDES.LCO)).toBeCloseTo(277.54305739888764, 8);
  });

  it('rotates vectors', () => {
    const { x, y } = rotate(1, 0, 90);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(1);
  });
});
