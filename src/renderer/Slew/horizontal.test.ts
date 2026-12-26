/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: horizontal.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { getHorizontal, type Position } from './horizontal';
import type { SystemName } from './systems';

// Calculated with astropy, without refraction. The azimuth is from the south.
const REFERENCE: [
  SystemName,
  Position,
  number,
  string,
  number,
  number,
  number,
][] = [
  ['icrs', [10.6847, 41.26875], 2000, 'APO', 1766600000, 134.606, 8.191],
  ['icrs', [250, -20], 2000, 'APO', 1766600000, 347.565, 36.195],
  ['icrs', [157.5, -41.2], 2000, 'LCO', 1766600000, 329.591, -9.822],
  ['fk5', [10.6847, 41.26875], 1975, 'APO', 1766600000, 134.873, 8.068],
  ['fk4', [10.0, 41.0], 1950, 'APO', 1766600000, 134.61, 8.194],
  ['galactic', [121.17, -21.57], 2000, 'APO', 1766600000, 134.606, 8.196],
  ['icrs', [10.6847, 41.26875], 2000, 'APO', 1782000000, 200.815, -11.559],
  ['icrs', [250, -20], 2000, 'APO', 1782000000, 71.448, -8.305],
  ['icrs', [157.5, -41.2], 2000, 'LCO', 1782000000, 301.624, 54.878],
  ['fk5', [10.6847, 41.26875], 1975, 'APO', 1782000000, 201.0, -11.33],
  ['fk4', [10.0, 41.0], 1950, 'APO', 1782000000, 200.813, -11.554],
  ['galactic', [121.17, -21.57], 2000, 'APO', 1782000000, 200.81, -11.557],
];

describe('getHorizontal', () => {
  it.each(REFERENCE)(
    'converts %s %s (%s) at %s, %s',
    (system, position, equinox, observatory, time, az, alt) => {
      const sky = getHorizontal(system, position, equinox, observatory, time);
      const error = Math.abs(sky.az - az) * Math.cos((alt * Math.PI) / 180);
      expect(error).toBeLessThan(0.02);
      expect(Math.abs(sky.alt - alt)).toBeLessThan(0.02);
    }
  );

  it('does not change the azimuth and altitude', () => {
    const sky = getHorizontal('observed', [0, 70], 2000, 'APO', 0);
    expect(sky).toMatchObject({ az: 0, alt: 70 });
    expect(sky.hourAngle).toBeCloseTo(0, 9);
  });

  it('accepts the hour angle', () => {
    // On the meridian, 10 degrees to the north of the zenith.
    const sky = getHorizontal('ha', [0, -19.0146], 2000, 'LCO', 0);
    expect(sky.alt).toBeCloseTo(80, 6);
    expect(sky.az).toBeCloseTo(180, 6);
    // To the west, so between 180 and 360 degrees.
    const west = getHorizontal('ha', [30, -29], 2000, 'LCO', 0);
    expect(west.hourAngle).toBe(30);
    expect(west.az).toBeGreaterThan(180);
  });
});
