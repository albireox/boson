/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: format.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  type AngleFormat,
  formatAlternative,
  formatAngle,
  formatCoordinate,
} from './format';

const getFormat = (
  raUnits: AngleFormat['raUnits'],
  style: AngleFormat['style']
): AngleFormat => ({ raUnits, style });

const HMS = getFormat('hours', 'sexagesimal');
const DMS = getFormat('degrees', 'sexagesimal');
const HOURS = getFormat('hours', 'decimal');
const DEGREES = getFormat('degrees', 'decimal');

describe('coordinates', () => {
  it.each([
    [HMS, '05:34:31.92', 'hms', '05:34:31.92', '83.63300°'],
    [DMS, '83:37:58.80', `°′″`, `83:37:58.80 °′″`, '83.63300°'],
    [HOURS, '5.575533', 'h', '5.575533 h', '83.63300°'],
    [DEGREES, '83.63300', '°', '83.63300°', '05:34:31.92'],
  ])('formats RA with %o', (format, value, unit, text, alternative) => {
    expect(formatCoordinate(83.633, 'RA', format)).toEqual({
      value,
      unit,
      text,
    });
    expect(formatAlternative(83.633, 'RA', format)).toBe(alternative);
  });

  it.each(['Dec', 'Az', 'Long'])('never uses hours for %s', (axis) => {
    for (const format of [HMS, DMS]) {
      expect(formatCoordinate(-5.05, axis, format).text).toBe('-05:03:00.00');
      expect(formatAlternative(-5.05, axis, format)).toBe('-5.05000°');
    }
    for (const format of [HOURS, DEGREES]) {
      expect(formatCoordinate(-5.05, axis, format).text).toBe('-5.05000°');
      expect(formatAlternative(-5.05, axis, format)).toBe('-05:03:00.00');
    }
  });

  it('does not change the hour angle', () => {
    for (const format of [HMS, DMS, HOURS, DEGREES]) {
      expect(formatCoordinate(-15, 'HA', format).text).toBe('-01:00:00.00');
      expect(formatAlternative(-15, 'HA', format)).toBe('-15.00000°');
    }
  });

  it('does not show a negative zero', () => {
    expect(formatAngle(-1e-9, DEGREES)).toBe('0.00000');
    expect(formatAngle(-0.00002, DEGREES)).toBe('-0.00002');
  });
});
