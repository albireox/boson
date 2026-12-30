/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: formats.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { convertAngle, type FormatName } from './formats';

describe('convertAngle', () => {
  const HALF = {
    degrees: '157.5',
    dms: '157:30:00.00',
    hours: '10.5',
    hms: '10:30:00.000',
  };

  it.each(Object.entries(HALF) as [FormatName, string][])(
    'converts from %s',
    (source, text) => {
      expect(convertAngle(source, text)).toEqual({ texts: HALF });
    }
  );

  it('keeps the sign and what the user wrote', () => {
    expect(convertAngle('dms', '−0 30 36').texts).toEqual({
      degrees: '-0.51',
      dms: '−0 30 36',
      hours: '-0.034',
      hms: '-00:02:02.400',
    });
    expect(convertAngle('degrees', '-0').texts.hours).toBe('0');
  });

  it('never has 60 seconds', () => {
    const { texts } = convertAngle('degrees', '14.9999999');
    expect(texts.dms).toBe('15:00:00.00');
    expect(texts.hms).toBe('01:00:00.000');
  });

  it('accepts the limits', () => {
    expect(convertAngle('hms', '24:00:00').texts.degrees).toBe('360');
    expect(convertAngle('hms', '24:00:01').error).toContain('Must be between');
    expect(convertAngle('degrees', '-360.1').error).toContain('Must be');
  });

  it.each([
    ['degrees', '10:30'],
    ['dms', '10h30m'],
    ['dms', '10:60:00'],
    ['hms', '10°30′'],
    ['hours', 'a'],
  ] as [FormatName, string][])('rejects %s %s', (source, text) => {
    const { texts, error } = convertAngle(source, text);
    expect(error).toBe('Not a valid angle');
    expect(Object.values(texts).filter(Boolean)).toEqual([text]);
  });

  it('is empty without an angle', () => {
    expect(convertAngle('hms', ' ').error).toBeUndefined();
    expect(convertAngle('hms', '').texts.degrees).toBe('');
  });
});
