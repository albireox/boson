/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: focus.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  fitCurve,
  getLimits,
  parseFocusData,
  parseFocusFit,
  getSecFocusKeyword,
  toSecondary,
} from './focus';

function keyword(values: unknown[]): Keyword {
  return { id: 1, date: 1, name: 'x.y', values, commander: null, code: 'i' };
}

describe('focus plot', () => {
  it('parses the points and skips the incomplete ones', () => {
    const data = keyword([12, 1, 1.5, -200, 2, null, 10, 3, 1.2, 100, 4, 1]);
    expect(parseFocusData(data)).toEqual([
      { camera: 'GFA1', number: 1, x: -200, y: 1.5 },
      { camera: 'GFA3', number: 3, x: 100, y: 1.2 },
    ]);
    expect(parseFocusData(keyword([12]))).toEqual([]);
    expect(parseFocusData(undefined)).toEqual([]);
  });

  it('gets the limits', () => {
    const data = keyword([12, 1, 1.5, -200]);
    expect(getLimits(undefined, [])).toEqual({ x: [-550, 550], y: [0, 2.5] });
    expect(getLimits(data, parseFocusData(data))).toEqual({
      x: [-250, 50],
      y: [0, 2],
    });
    expect(getLimits(keyword([12]), [])).toEqual({
      x: [-50, 50],
      y: [0, 0.5],
    });
  });

  it('fits a parabola', () => {
    const fit = parseFocusFit(keyword([12, 1, 2, -8, 1, 0.9, 1]));
    expect(fit).toMatchObject({ exposure: 12, offset: 2, fwhm: 1, r2: 0.9 });
    const curve = fitCurve(fit!, [0, 99]);
    expect(curve.x).toHaveLength(100);
    expect(curve.y[1]).toBe(-5);
    expect(parseFocusFit(keyword([12, 1, null, -8, 1]))).toBeUndefined();
    expect(parseFocusFit(keyword([12, 1, 0, 0, 1]))?.offset).toBeUndefined();
  });

  it('does not have a best focus without a minimum', () => {
    const fit = parseFocusFit(keyword([12, 1, -2, -8, 1, 0.9, 1]));
    expect(fit).toMatchObject({ a: -2, r2: 0.9 });
    expect(fit?.offset).toBeUndefined();
    expect(fit?.fwhm).toBeUndefined();
  });

  it('ignores the fits that failed', () => {
    const values = [12, -999, -999, -999, -999, -999, -999];
    expect(parseFocusFit(keyword(values))).toBeUndefined();
  });

  it('converts the results to the offsets of the secondary', () => {
    // From a real exposure at APO. The last value is calculated by cherno.
    const values = [162, 1.6, 1.561e-6, 0.0005714, 1.653, 0.871, 30.8];
    const fit = parseFocusFit(keyword(values));
    const data = keyword([162, 3, 1.614, -428, 6, 2.399, 566, 5, 1.708, 0]);
    const points = parseFocusData(data);
    const limits = getLimits(data, points);
    const converted = toSecondary(points, limits, fit, 5.94);

    expect(converted.fit?.offset).toBeCloseTo(30.8, 1);
    expect(converted.fit?.fwhm).toBe(1.6);
    expect(converted.points.map(({ x }) => x)).toEqual([
      428 / 5.94,
      -566 / 5.94,
      0,
    ]);
    expect(converted.limits).toEqual({
      x: [-616 / 5.94, 478 / 5.94],
      y: limits.y,
    });
    // The curve is the same one, seen from the other side.
    const original = fitCurve(fit!, limits.x).y.toReversed();
    fitCurve(converted.fit!, converted.limits.x).y.forEach((y, i) =>
      expect(y).toBeCloseTo(original[i])
    );
    expect(toSecondary([], limits, undefined, 5.94).fit).toBeUndefined();
  });

  it('uses the keyword of each observatory', () => {
    expect(getSecFocusKeyword('APO')).toBe('tcc.SecFocus');
    expect(getSecFocusKeyword('LCO')).toBe('lcotcc.secFocus');
  });
});
