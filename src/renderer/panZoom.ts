/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: panZoom.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Zooms and moves something that is shown in an element, such as a diagram.

export interface Point {
  x: number;
  y: number;
}

/**
 * The part that is visible. The positions are relative to the size of the element, with
 * the origin at the centre of the contents. Without zoom, the edges of the element are at
 * -0.5 and 0.5. As in SVG, y increases downwards.
 */
export interface View {
  center: Point;
  zoom: number;
}

export interface Limits {
  maxZoom: number;
  /** The size of the contents without zoom, if they do not fill the element. */
  extent?: Point;
}

/** Shows everything. */
export const FULL_VIEW: View = { center: { x: 0, y: 0 }, zoom: 1 };

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value));
}

/** Prevents an empty space around the contents, unless they are smaller. */
export function constrain({ center, zoom }: View, limits: Limits): View {
  if (zoom <= 1) return FULL_VIEW;
  const { maxZoom, extent = { x: 1, y: 1 } } = limits;
  const newZoom = Math.min(zoom, maxZoom);
  const limit = {
    x: Math.max(0, extent.x / 2 - 0.5 / newZoom),
    y: Math.max(0, extent.y / 2 - 0.5 / newZoom),
  };
  return {
    zoom: newZoom,
    center: {
      x: clamp(center.x, -limit.x, limit.x),
      y: clamp(center.y, -limit.y, limit.y),
    },
  };
}

/** Moves the contents a fraction of the size of the element. */
export function pan(view: View, dx: number, dy: number, limits: Limits): View {
  const { center, zoom } = constrain(view, limits);
  return constrain(
    { zoom, center: { x: center.x - dx / zoom, y: center.y - dy / zoom } },
    limits
  );
}

/**
 * Changes the zoom without moving what is at a point of the element, which is relative to
 * its centre and size.
 */
export function zoomAt(
  view: View,
  factor: number,
  point: Point,
  limits: Limits
): View {
  const current = constrain(view, limits);
  const zoom = clamp(current.zoom * factor, 1, limits.maxZoom);
  const change = 1 / current.zoom - 1 / zoom;
  return constrain(
    {
      zoom,
      center: {
        x: current.center.x + point.x * change,
        y: current.center.y + point.y * change,
      },
    },
    limits
  );
}

/** Moves the view to a point of the contents, but only if it is not visible. */
export function showPoint(view: View, point: Point, limits: Limits): View {
  const { center, zoom } = constrain(view, limits);
  const half = 0.5 / zoom;
  const isVisible =
    Math.abs(point.x - center.x) < half && Math.abs(point.y - center.y) < half;
  return isVisible ? view : constrain({ zoom, center: point }, limits);
}
