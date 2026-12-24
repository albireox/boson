/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: view.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

/** The width and height of something. */
export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/**
 * The part of the image that is visible. The coordinates start at the top left corner, both
 * in the image and in the element that shows it.
 */
export interface View {
  /** The point of the image at the centre of the element. */
  center: Point;
  /** The size of a pixel of the image in the element. */
  zoom: number;
}

export const MAX_ZOOM = 64;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value));
}

/** Shows all the image, as big as possible. */
export function getFitView(image: Size, element: Size): View {
  return {
    center: { x: image.width / 2, y: image.height / 2 },
    zoom: Math.min(element.width / image.width, element.height / image.height),
  };
}

export function toImage(view: View, element: Size, point: Point): Point {
  return {
    x: view.center.x + (point.x - element.width / 2) / view.zoom,
    y: view.center.y + (point.y - element.height / 2) / view.zoom,
  };
}

export function toElement(view: View, element: Size, point: Point): Point {
  return {
    x: element.width / 2 + (point.x - view.center.x) * view.zoom,
    y: element.height / 2 + (point.y - view.center.y) * view.zoom,
  };
}

/** Moves the image, without losing it. */
export function pan(view: View, image: Size, dx: number, dy: number): View {
  return {
    ...view,
    center: {
      x: clamp(view.center.x - dx / view.zoom, 0, image.width),
      y: clamp(view.center.y - dy / view.zoom, 0, image.height),
    },
  };
}

/** Changes the zoom without moving the point of the image that is at `point`. */
export function zoomAt(
  view: View,
  image: Size,
  element: Size,
  factor: number,
  point: Point = { x: element.width / 2, y: element.height / 2 }
): View {
  const fit = getFitView(image, element).zoom;
  const zoom = clamp(
    view.zoom * factor,
    Math.min(fit / 4, view.zoom),
    Math.max(MAX_ZOOM, view.zoom)
  );
  const fixed = toImage(view, element, point);
  return {
    zoom,
    center: {
      x: clamp(fixed.x - (point.x - element.width / 2) / zoom, 0, image.width),
      y: clamp(
        fixed.y - (point.y - element.height / 2) / zoom,
        0,
        image.height
      ),
    },
  };
}
