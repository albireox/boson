/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: panZoom.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  constrain,
  FULL_VIEW,
  pan,
  showPoint,
  type View,
  zoomAt,
} from './panZoom';

/** What is at a point of the element. */
function getTarget({ center, zoom }: View, point: { x: number; y: number }) {
  return { x: center.x + point.x / zoom, y: center.y + point.y / zoom };
}

const LIMITS = { maxZoom: 12 };

describe('panZoom', () => {
  it('zooms without moving what is under the pointer', () => {
    const point = { x: 0.3, y: -0.2 };
    const first = zoomAt(FULL_VIEW, 2, point, LIMITS);
    expect(first.zoom).toBe(2);
    expect(getTarget(first, point).x).toBeCloseTo(0.3);
    expect(getTarget(first, point).y).toBeCloseTo(-0.2);

    const other = { x: -0.1, y: 0.4 };
    const target = getTarget(first, other);
    const second = zoomAt(first, 1.5, other, LIMITS);
    expect(getTarget(second, other).x).toBeCloseTo(target.x);
    expect(getTarget(second, other).y).toBeCloseTo(target.y);
  });

  it('limits the zoom', () => {
    const point = { x: 0.5, y: 0.5 };
    expect(zoomAt(FULL_VIEW, 1000, point, LIMITS).zoom).toBe(12);
    // It must be the same object, since the button to reset is only shown if zoomed.
    expect(
      zoomAt(zoomAt(FULL_VIEW, 3, point, LIMITS), 0.01, point, LIMITS)
    ).toBe(FULL_VIEW);
    expect(zoomAt(FULL_VIEW, 0.5, point, LIMITS)).toBe(FULL_VIEW);
  });

  it('does not move out of the diagram', () => {
    const view = zoomAt(FULL_VIEW, 2, { x: 0, y: 0 }, LIMITS);
    expect(pan(view, 0.2, -0.1, LIMITS).center).toEqual({ x: -0.1, y: 0.05 });
    expect(pan(view, 10, -10, LIMITS).center).toEqual({ x: -0.25, y: 0.25 });
    expect(pan(FULL_VIEW, 0.2, 0.2, LIMITS)).toBe(FULL_VIEW);
  });

  it('shows a point only if it is not visible', () => {
    const view = zoomAt(FULL_VIEW, 4, { x: 0, y: 0 }, LIMITS);
    expect(showPoint(view, { x: 0.1, y: 0.1 }, LIMITS)).toBe(view);
    expect(showPoint(view, { x: 0.3, y: 0 }, LIMITS).center).toEqual({
      x: 0.3,
      y: 0,
    });
    expect(showPoint(FULL_VIEW, { x: 0.4, y: 0.4 }, LIMITS)).toBe(FULL_VIEW);
  });

  it('does not move contents that are smaller than the element', () => {
    const limits = { maxZoom: 8, extent: { x: 0.5, y: 1 } };
    const view = zoomAt(FULL_VIEW, 2, { x: 0.4, y: 0.4 }, limits);
    expect(view.center).toEqual({ x: 0, y: 0.2 });
    expect(pan(view, 0.5, 0, limits).center.x).toBeCloseTo(0);
    const larger = zoomAt(view, 2, { x: 0, y: 0 }, limits);
    expect(pan(larger, -9, 0, limits).center.x).toBeCloseTo(0.125);
  });

  it('corrects a view that is out of the limits', () => {
    const view = { center: { x: 0.45, y: 0 }, zoom: 20 };
    expect(constrain(view, LIMITS)).toEqual({
      center: { x: 0.45, y: 0 },
      zoom: 12,
    });
    expect(constrain({ ...view, zoom: 2 }, LIMITS).center.x).toBe(0.25);
  });
});
