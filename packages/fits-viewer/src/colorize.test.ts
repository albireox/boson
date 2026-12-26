/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: colorize.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { colorize, createColorTable } from './colorize';
import { COLORMAPS, getColor } from './colormaps';
import Header from './Header';
import { createScale, SCALES } from './scales';

const getRed = (color: number) => color & 0xff;

describe('colour maps', () => {
  it('interpolates the colours', () => {
    expect(getColor('grey', 0.5)).toEqual([128, 128, 128]);
    expect(getColor('green', 1)).toEqual([0, 255, 0]);
    expect(getColor('heat', 0.34)).toEqual([255, 87, 0]);
    expect(getColor('viridis', 0)).toEqual([0x44, 0x01, 0x54]);
    expect(getColor('magma', 1)).toEqual([0xfc, 0xfd, 0xbf]);
  });

  it.each(COLORMAPS)('gets brighter (%s)', (name) => {
    const sum = (position: number) =>
      getColor(name, position).reduce((total, value) => total + value, 0);
    expect(sum(0)).toBeLessThan(sum(0.5));
    expect(sum(0.5)).toBeLessThan(sum(1));
  });
});

describe('scales', () => {
  const pixels = Float32Array.from({ length: 1000 }, (_, i) => (i / 999) ** 4);

  it.each(SCALES)('goes from the first to the last colour (%s)', (name) => {
    const scale = createScale(name, pixels, [0, 1]);
    const values = [0, 0.25, 0.5, 0.75, 1].map(scale);
    expect(values[0]).toBeCloseTo(0);
    expect(values[4]).toBeCloseTo(1, 1);
    expect(values).toEqual(values.toSorted((a, b) => a - b));
  });

  it('uses the same number of pixels for each colour', () => {
    const scale = createScale('histeq', pixels, [0, 1]);
    // Half of the pixels are below this value.
    expect(scale(0.5 ** 4)).toBeCloseTo(0.5, 1);
    expect(createScale('histeq', pixels, [5, 5])(0.5)).toBe(0.5);
  });
});

describe('colorize', () => {
  const linear = (value: number) => value;
  const header = new Header([]);

  it('starts at the top, and does not show NaN', () => {
    const table = createColorTable('grey', linear);
    const pixels = new Float32Array([-5, 0, 5, NaN, 10, 20]);
    const output = new Uint32Array(6);
    colorize({ width: 2, height: 3, pixels, header }, [0, 10], table, output);
    expect([...output].map(getRed)).toEqual([255, 255, 128, 0, 0, 0]);
    expect(output[3]).toBe(0);
    expect(output[4]).toBe(table[0]);
    expect(table[0]).not.toBe(0);
  });

  it('works if all the values are the same', () => {
    const table = createColorTable('grey', linear);
    const output = new Uint32Array(1);
    const pixels = new Uint8Array([7]);
    colorize({ width: 1, height: 1, pixels, header }, [7, 7], table, output);
    expect(output[0]).toBe(table[0]);
  });

  it('changes the contrast and the bias', () => {
    const getValue = (options: { contrast?: number; bias?: number }) =>
      getRed(createColorTable('grey', linear, options)[8192]);
    expect(getValue({})).toBe(128);
    expect(getValue({ bias: 0.75 })).toBe(64);
    expect(getValue({ bias: 0.6, contrast: 10 })).toBe(0);
  });
});
