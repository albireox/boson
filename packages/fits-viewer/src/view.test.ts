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
    const view = zoomAt(fit, image, element, 3, point);
    expect(view.zoom).toBe(6);
    expect(toImage(view, element, point)).toEqual(before);
    expect(zoomAt(fit, image, element, 2).center).toEqual(fit.center);
  });

  it('limits the zoom', () => {
    expect(zoomAt(fit, image, element, 1e6).zoom).toBe(MAX_ZOOM);
    expect(zoomAt(fit, image, element, 1e-6).zoom).toBe(0.5);
  });

  it('does not lose the image', () => {
    expect(pan(fit, image, 20, -10).center).toEqual({ x: 90, y: 55 });
    expect(pan(fit, image, 1e4, -1e4).center).toEqual({ x: 0, y: 100 });
  });
});
