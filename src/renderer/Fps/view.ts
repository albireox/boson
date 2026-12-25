/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: view.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The part of the diagram that is visible, which is always a square.

/** With this zoom only a few robots are visible. */
export const MAX_ZOOM = 12;

interface Point {
  x: number;
  y: number;
}

/**
 * Everything is relative to the size of the diagram, with the origin at its centre, so
 * its edges are at -0.5 and 0.5. As in SVG, y increases downwards.
 */
export interface View {
  center: Point;
  zoom: number;
}

/** Shows all the diagram. */
export const FULL_VIEW: View = { center: { x: 0, y: 0 }, zoom: 1 };

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value));
}

/** Prevents an empty space around the diagram. */
function constrain({ center, zoom }: View): View {
  if (zoom <= 1) return FULL_VIEW;
  const limit = 0.5 - 0.5 / zoom;
  return {
    zoom,
    center: {
      x: clamp(center.x, -limit, limit),
      y: clamp(center.y, -limit, limit),
    },
  };
}

/** Moves the diagram a fraction of the size of the element that shows it. */
export function pan({ center, zoom }: View, dx: number, dy: number): View {
  return constrain({
    zoom,
    center: { x: center.x - dx / zoom, y: center.y - dy / zoom },
  });
}

/**
 * Changes the zoom without moving what is at a point of the element, which is relative to
 * its centre and size.
 */
export function zoomAt(view: View, factor: number, point: Point): View {
  const { center } = view;
  const zoom = clamp(view.zoom * factor, 1, MAX_ZOOM);
  const change = 1 / view.zoom - 1 / zoom;
  return constrain({
    zoom,
    center: {
      x: center.x + point.x * change,
      y: center.y + point.y * change,
    },
  });
}

/** Moves the view to a point of the diagram, but only if it is not visible. */
export function showPoint(view: View, point: Point): View {
  const { center, zoom } = view;
  const half = 0.5 / zoom;
  const isVisible =
    Math.abs(point.x - center.x) < half && Math.abs(point.y - center.y) < half;
  return isVisible ? view : constrain({ zoom, center: point });
}

/** The `viewBox` of a SVG that goes from `-limit` to `limit`. */
export function getViewBox({ center, zoom }: View, limit: number) {
  const size = (2 * limit) / zoom;
  const x = center.x * 2 * limit - size / 2;
  const y = center.y * 2 * limit - size / 2;
  return `${x} ${y} ${size} ${size}`;
}
