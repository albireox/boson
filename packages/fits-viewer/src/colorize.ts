/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: colorize.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { type ColormapName, getColor } from './colormaps';
import type { Limits } from './limits';
import type { FitsImage } from './readImage';
import type { Scale } from './scales';

/** The number of colours calculated, which must be enough for the logarithmic scales. */
const TABLE_SIZE = 16384;

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

/** The colours for values that go from one limit to the other, as RGBA. */
export function createColorTable(
  colormap: ColormapName,
  scale: Scale,
  { contrast = 1, bias = 0.5 } = {}
) {
  // Interpolate only once for each position in the colour map.
  const colors = Array.from({ length: 1024 }, (_, i) =>
    getColor(colormap, i / 1023)
  );
  const bytes = new Uint8Array(TABLE_SIZE * 4);
  for (let i = 0; i < TABLE_SIZE; i += 1) {
    const position = clamp(scale(i / (TABLE_SIZE - 1)));
    const adjusted = clamp((position - bias) * contrast + 0.5);
    bytes.set(colors[Math.round(adjusted * 1023)], i * 4);
    bytes[i * 4 + 3] = 255;
  }
  return new Uint32Array(bytes.buffer);
}

/**
 * Writes the colours of the pixels in `output`, starting at the top of the image. The
 * pixels that are NaN are transparent.
 */
export function colorize(
  { width, height, pixels }: FitsImage,
  [low, high]: Limits,
  table: Uint32Array,
  output: Uint32Array
) {
  const last = table.length - 1;
  const factor = high > low ? last / (high - low) : 0;
  let index = 0;
  for (let y = height - 1; y >= 0; y -= 1) {
    const end = (y + 1) * width;
    for (let i = y * width; i < end; i += 1) {
      const position = (pixels[i] - low) * factor;
      if (position >= last) output[index] = table[last];
      else if (position > 0) output[index] = table[Math.round(position)];
      else if (position <= 0) output[index] = table[0];
      else output[index] = 0;
      index += 1;
    }
  }
}
