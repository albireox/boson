/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: limits.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { getDataLimits, getLimits } from './limits';
import Header from './Header';

/** A background between 1000 and 1100, and a few bright pixels. */
function createImage(width: number, height: number) {
  const pixels = Float32Array.from(
    { length: width * height },
    (_, i) => 1000 + ((i * 7919) % 101)
  );
  for (let i = 0; i < pixels.length; i += 997) pixels[i] = 50_000;
  return { width, height, pixels, header: new Header([]) };
}

describe('getDataLimits', () => {
  it('ignores the values that are not finite', () => {
    const pixels = new Float32Array([NaN, 3, -Infinity, -2, Infinity]);
    expect(getDataLimits(pixels)).toEqual([-2, 3]);
    expect(getDataLimits(new Float32Array([NaN]))).toEqual([0, 0]);
  });
});

describe('zscale', () => {
  it('ignores the bright pixels', () => {
    const image = createImage(300, 200);
    const [low, high] = getLimits(image, 'zscale');
    expect(low).toBe(1000);
    expect(high).toBeGreaterThan(1100);
    expect(high).toBeLessThan(1400);
    expect(getLimits(image, 'dataminmax')).toEqual([1000, 50_000]);
  });

  it('works with constant and very small images', () => {
    const constant = createImage(50, 50);
    constant.pixels.fill(7);
    expect(getLimits(constant, 'zscale')).toEqual([7, 7]);

    const small = createImage(2, 1);
    expect(getLimits(small, 'zscale')).toEqual(getDataLimits(small.pixels));
  });
});
