/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: view.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Limits, View } from 'renderer/panZoom';

/** With this zoom only a few robots are visible. */
export const LIMITS: Limits = { maxZoom: 12 };

/** The `viewBox` of a SVG that goes from `-limit` to `limit`. */
export function getViewBox({ center, zoom }: View, limit: number) {
  const size = (2 * limit) / zoom;
  const x = center.x * 2 * limit - size / 2;
  const y = center.y * 2 * limit - size / 2;
  return `${x} ${y} ${size} ${size}`;
}
