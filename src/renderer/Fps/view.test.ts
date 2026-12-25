/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: view.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  FULL_VIEW,
  getViewBox,
  MAX_ZOOM,
  pan,
  showPoint,
  type View,
  zoomAt,
} from './view';

/** What is at a point of the element. */
function getTarget({ center, zoom }: View, point: { x: number; y: number }) {
  return { x: center.x + point.x / zoom, y: center.y + point.y / zoom };
}

describe('view', () => {
  it('zooms without moving what is under the pointer', () => {
    const point = { x: 0.3, y: -0.2 };
    const first = zoomAt(FULL_VIEW, 2, point);
    expect(first.zoom).toBe(2);
    expect(getTarget(first, point).x).toBeCloseTo(0.3);
    expect(getTarget(first, point).y).toBeCloseTo(-0.2);

    const other = { x: -0.1, y: 0.4 };
    const target = getTarget(first, other);
    const second = zoomAt(first, 1.5, other);
    expect(getTarget(second, other).x).toBeCloseTo(target.x);
    expect(getTarget(second, other).y).toBeCloseTo(target.y);
  });

  it('limits the zoom', () => {
    const point = { x: 0.5, y: 0.5 };
    expect(zoomAt(FULL_VIEW, 1000, point).zoom).toBe(MAX_ZOOM);
    // It must be the same object, since the button to reset is only shown if zoomed.
    expect(zoomAt(zoomAt(FULL_VIEW, 3, point), 0.01, point)).toBe(FULL_VIEW);
    expect(zoomAt(FULL_VIEW, 0.5, point)).toBe(FULL_VIEW);
  });

  it('does not move out of the diagram', () => {
    const view = zoomAt(FULL_VIEW, 2, { x: 0, y: 0 });
    expect(pan(view, 0.2, -0.1).center).toEqual({ x: -0.1, y: 0.05 });
    expect(pan(view, 10, -10).center).toEqual({ x: -0.25, y: 0.25 });
    expect(pan(FULL_VIEW, 0.2, 0.2)).toBe(FULL_VIEW);
  });

  it('shows a point only if it is not visible', () => {
    const view = zoomAt(FULL_VIEW, 4, { x: 0, y: 0 });
    expect(showPoint(view, { x: 0.1, y: 0.1 })).toBe(view);
    expect(showPoint(view, { x: 0.3, y: 0 }).center).toEqual({ x: 0.3, y: 0 });
    expect(showPoint(FULL_VIEW, { x: 0.4, y: 0.4 })).toBe(FULL_VIEW);
  });

  it('gets the view box', () => {
    expect(getViewBox(FULL_VIEW, 100)).toBe('-100 -100 200 200');
    const view = { center: { x: 0.25, y: -0.25 }, zoom: 2 };
    expect(getViewBox(view, 100)).toBe('0 -100 100 100');
  });
});
