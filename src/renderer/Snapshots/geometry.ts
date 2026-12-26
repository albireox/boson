/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: geometry.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Where each point of a page of a PDF is in the window. Without zoom all the page is
// visible, at the centre.

import type { Limits, Point, View } from 'renderer/panZoom';

export interface Size {
  width: number;
  height: number;
}

/** With this zoom the names of the positioners are easy to read. */
export const MAX_ZOOM = 8;

/** Pixels for each unit of the page, without zoom. */
function getFitScale(page: Size, element: Size) {
  return Math.min(element.width / page.width, element.height / page.height);
}

export function getLimits(page: Size, element: Size): Limits {
  const scale = getFitScale(page, element);
  return {
    maxZoom: MAX_ZOOM,
    extent: {
      x: (page.width * scale) / element.width,
      y: (page.height * scale) / element.height,
    },
  };
}

/** The scale of the page, and the position of its top left corner, in pixels. */
export function getPlacement(page: Size, element: Size, view: View) {
  const { center, zoom } = view;
  const scale = getFitScale(page, element) * zoom;
  return {
    scale,
    x: (0.5 - center.x * zoom) * element.width - (page.width * scale) / 2,
    y: (0.5 - center.y * zoom) * element.height - (page.height * scale) / 2,
  };
}

/** A point of the page as a position of `View`. */
export function toViewPoint(page: Size, element: Size, point: Point): Point {
  const scale = getFitScale(page, element);
  return {
    x: ((point.x - page.width / 2) * scale) / element.width,
    y: ((point.y - page.height / 2) * scale) / element.height,
  };
}

/** The part of a text of a PDF that is needed to know where it is. */
interface TextItem {
  /** Its last two values are the start of the baseline. */
  transform: number[];
  width: number;
  height: number;
}

/** In these fonts the capital letters and the numbers are this high. */
const CAPITAL_HEIGHT = 0.73;

/**
 * The centre of a text, in the units of the PDF. The names of the positioners are at the
 * centre of each one, and rotated with it.
 */
export function getTextCenter({ transform, width, height }: TextItem): Point {
  const [a, b, c, d, x, y] = transform;
  const along = width / 2 / (Math.hypot(a, b) || 1);
  const up = (height * CAPITAL_HEIGHT) / 2 / (Math.hypot(c, d) || 1);
  return { x: x + a * along + c * up, y: y + b * along + d * up };
}
