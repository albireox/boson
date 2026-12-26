/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: layout.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { getArms, getLayout, getSextantAngle, SEXTANTS } from './layout';

function getAngle({ x, y }: { x: number; y: number }) {
  return (Math.atan2(y, x) * 180) / Math.PI;
}

/** The difference between two angles, from 0 to 180. */
function compare(a: number, b: number) {
  return Math.abs(((((a - b) % 360) + 540) % 360) - 180);
}

describe('layout of the FPS', () => {
  it.each(['APO', 'LCO'])('is complete at %s', (observatory) => {
    const layout = getLayout(observatory)!;
    const ids = new Set(layout.positioners.map(({ id }) => id));
    expect(ids.size).toBe(500);
    expect(layout.positioners.filter(({ apogee }) => apogee)).toHaveLength(298);
    expect(layout.fiducials).toHaveLength(60);

    for (const sextant of SEXTANTS) {
      const angle = getSextantAngle(sextant);
      const gfa = layout.gfas.find(({ id }) => id === sextant)!;
      expect(compare(getAngle(gfa), angle)).toBeLessThan(1);

      const positioners = layout.positioners.filter(
        (positioner) => positioner.sextant === sextant
      );
      const sum = positioners.reduce(
        (total, { x, y }) => ({ x: total.x + x, y: total.y + y }),
        { x: 0, y: 0 }
      );
      expect(compare(getAngle(sum), angle)).toBeLessThan(5);
    }
  });

  it('does not exist for other observatories', () => {
    expect(getLayout('')).toBeUndefined();
  });

  it('calculates the position of the arms', () => {
    const layout = {
      id: 1,
      hole: 'R0C1',
      x: 100,
      y: 50,
      sextant: 1,
      apogee: true,
      alphaOffset: 0,
      betaOffset: 0,
    };
    const round = (alpha: number, beta: number, offsets = {}) => {
      const { elbow, tip } = getArms({ ...layout, ...offsets }, alpha, beta);
      return [elbow.x, elbow.y, tip.x, tip.y].map(
        (value) => Math.round(value * 10) / 10
      );
    };
    expect(round(0, 0)).toEqual([100, 42.6, 100, 27.9]);
    expect(round(90, 0)).toEqual([107.4, 50, 122.1, 50]);
    // Folded over the alpha arm.
    expect(round(0, 180)).toEqual([100, 42.6, 100, 57.3]);
    expect(round(80, 90, { alphaOffset: 10, betaOffset: -90 })).toEqual([
      107.4, 50, 122.1, 50,
    ]);
  });
});
