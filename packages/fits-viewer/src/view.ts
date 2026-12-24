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

/**
 * Changes the view so that there is not empty space around the image, except if it is
 * smaller than the element, in which case it is centred.
 */
export function constrain(view: View, image: Size, element: Size): View {
  const fit = getFitView(image, element).zoom;
  const zoom = clamp(view.zoom, fit, Math.max(MAX_ZOOM, fit));
  const getCenter = (value: number, imageSize: number, elementSize: number) => {
    const half = elementSize / zoom / 2;
    return half * 2 >= imageSize
      ? imageSize / 2
      : clamp(value, half, imageSize - half);
  };
  return {
    zoom,
    center: {
      x: getCenter(view.center.x, image.width, element.width),
      y: getCenter(view.center.y, image.height, element.height),
    },
  };
}

/** Moves the image. */
export function pan(
  view: View,
  image: Size,
  element: Size,
  dx: number,
  dy: number
): View {
  const { center, zoom } = view;
  return constrain(
    { zoom, center: { x: center.x - dx / zoom, y: center.y - dy / zoom } },
    image,
    element
  );
}

/**
 * Changes the zoom without moving the point of the image that is at `point`, if possible.
 * The image cannot be smaller than what fits in the element.
 */
export function zoomAt(
  view: View,
  image: Size,
  element: Size,
  factor: number,
  point: Point = { x: element.width / 2, y: element.height / 2 }
): View {
  const { zoom } = constrain(
    { ...view, zoom: view.zoom * factor },
    image,
    element
  );
  const fixed = toImage(view, element, point);
  const center = {
    x: fixed.x - (point.x - element.width / 2) / zoom,
    y: fixed.y - (point.y - element.height / 2) / zoom,
  };
  return constrain({ zoom, center }, image, element);
}
