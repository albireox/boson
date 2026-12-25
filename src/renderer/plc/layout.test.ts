/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: layout.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { Interlocks } from './evaluate';
import { getBlockingWires, getLogicLayout } from './layout';
import { type Logic, RESULTS } from './logic';

describe('getLogicLayout', () => {
  it('places the gates after their inputs', () => {
    const layout = getLogicLayout(['and', 'a', ['or', 'b', ['not', 'c']], 'd']);
    expect(layout.inputs.map(({ name }) => name)).toEqual(['a', 'b', 'c', 'd']);
    const [or, and] = layout.gates;
    expect([or.type, and.type]).toEqual(['or', 'and']);
    expect(and.x).toBeGreaterThan(or.x);
    expect(or.y).toBe((layout.inputs[1].y + layout.inputs[2].y) / 2);
    expect(layout.wires.filter((wire) => wire.isNegated)).toMatchObject([
      { logic: 'c', gate: 0 },
    ]);
    expect(layout.wires.at(-1)?.gate).toBeNull();
  });

  it('has a place for each input of all the results', () => {
    for (const { logic } of RESULTS.values()) {
      const { inputs, height, width, wires } = getLogicLayout(logic);
      expect(new Set(inputs.map(({ y }) => y)).size).toBe(inputs.length);
      expect(inputs.every(({ y }) => y < height)).toBe(true);
      expect(wires.every(({ x1, x2 }) => x1 < x2 && x2 < width)).toBe(true);
    }
  });
});

describe('getBlockingWires', () => {
  const getNames = (bits: Record<string, boolean>, logic: Logic) => {
    const layout = getLogicLayout(logic);
    const blocking = getBlockingWires(
      layout,
      new Interlocks(new Map(Object.entries(bits)))
    );
    return layout.wires
      .filter((_, index) => blocking[index])
      .map((wire) => (typeof wire.logic === 'string' ? wire.logic : '*'));
  };
  const logic: Logic = ['and', 'a', ['or', 'b', ['not', 'c']], 'd'];

  it('follows what decides the output', () => {
    expect(getNames({ a: true, b: true, c: true, d: true }, logic)).toEqual([]);
    expect(getNames({ a: true, b: false, c: true, d: true }, logic)).toEqual([
      'b',
      'c',
      '*',
      '*',
    ]);
    // The OR is true, so its inputs do not matter.
    expect(getNames({ a: false, b: false, c: false, d: true }, logic)).toEqual([
      'a',
      '*',
    ]);
  });

  it('works without gates', () => {
    expect(getNames({ a: false }, 'a')).toEqual(['a']);
    expect(getNames({ a: true }, 'a')).toEqual([]);
  });
});
