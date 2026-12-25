/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: geometry.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { FULL_VIEW } from 'renderer/panZoom';
import { describe, expect, it } from 'vite-plus/test';
import {
  getLimits,
  getPlacement,
  getTextCenter,
  MAX_ZOOM,
  toViewPoint,
} from './geometry';

const PAGE = { width: 720, height: 720 };
const ELEMENT = { width: 800, height: 360 };

describe('page', () => {
  it('fits in the window', () => {
    expect(getPlacement(PAGE, ELEMENT, FULL_VIEW)).toEqual({
      scale: 0.5,
      x: 220,
      y: 0,
    });
    expect(getLimits(PAGE, ELEMENT)).toEqual({
      maxZoom: MAX_ZOOM,
      extent: { x: 0.45, y: 1 },
    });
  });

  it('shows a point at the centre', () => {
    const point = { x: 100, y: 500 };
    const view = { center: toViewPoint(PAGE, ELEMENT, point), zoom: 4 };
    const { scale, x, y } = getPlacement(PAGE, ELEMENT, view);
    expect(scale).toBe(2);
    expect(x + point.x * scale).toBeCloseTo(400);
    expect(y + point.y * scale).toBeCloseTo(180);
  });
});

it('gets the centre of a text', () => {
  const size = { width: 6, height: 2 };
  const text = getTextCenter({ transform: [2, 0, 0, 2, 10, 20], ...size });
  expect(text.x).toBeCloseTo(13);
  expect(text.y).toBeCloseTo(20.73);
  // Rotated 90 degrees.
  const rotated = getTextCenter({ transform: [0, 2, -2, 0, 10, 20], ...size });
  expect(rotated.x).toBeCloseTo(9.27);
  expect(rotated.y).toBeCloseTo(23);
});
