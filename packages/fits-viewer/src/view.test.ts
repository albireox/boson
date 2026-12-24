/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: view.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { getFitView, MAX_ZOOM, pan, toElement, toImage, zoomAt } from './view';

const image = { width: 200, height: 100 };
const element = { width: 400, height: 400 };
const fit = getFitView(image, element);

describe('view', () => {
  it('shows all the image', () => {
    expect(fit).toEqual({ center: { x: 100, y: 50 }, zoom: 2 });
    expect(toElement(fit, element, { x: 0, y: 0 })).toEqual({ x: 0, y: 100 });
    expect(toImage(fit, element, { x: 0, y: 100 })).toEqual({ x: 0, y: 0 });
  });

  it('zooms without moving a point', () => {
    const point = { x: 300, y: 250 };
    const before = toImage(fit, element, point);
    const view = zoomAt(fit, image, element, 5, point);
    expect(view.zoom).toBe(10);
    expect(toImage(view, element, point)).toEqual(before);
    expect(zoomAt(fit, image, element, 2).center).toEqual(fit.center);
  });

  it('limits the zoom', () => {
    expect(zoomAt(fit, image, element, 1e6).zoom).toBe(MAX_ZOOM);
    const tiny = { width: 2, height: 2 };
    expect(zoomAt(getFitView(tiny, element), tiny, element, 2).zoom).toBe(200);
  });

  it('does not zoom out more than what fits, and centres the image', () => {
    const corner = { x: 400, y: 400 };
    const view = zoomAt(fit, image, element, 10, corner);
    expect(zoomAt(view, image, element, 0.01, corner)).toEqual(fit);
    expect(zoomAt(fit, image, element, 0.5, corner)).toEqual(fit);
  });

  it('moves the image, without empty space around it', () => {
    const view = zoomAt(fit, image, element, 5);
    expect(pan(view, image, element, 20, -10).center).toEqual({ x: 98, y: 51 });
    expect(pan(view, image, element, 1e4, -1e4).center).toEqual({
      x: 20,
      y: 80,
    });
    expect(pan(fit, image, element, 20, -10)).toEqual(fit);
  });
});
