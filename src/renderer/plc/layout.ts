/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: layout.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The positions of the elements in the diagram of a result. The inputs are at the left, one
// in each row, and each gate is at the right of its inputs.

import type { Interlocks } from './evaluate';
import type { Logic } from './logic';

export interface InputNode {
  name: string;
  y: number;
}

/** A line between the output of an element and the bar at the left of a gate. */
export interface Wire {
  logic: Logic;
  /** Whether it is inverted when it reaches the gate. */
  isNegated: boolean;
  x1: number;
  x2: number;
  y: number;
  /** The gate to which it goes, or `null` for the output of the diagram. */
  gate: number | null;
}

export interface GateNode {
  type: 'and' | 'or';
  logic: Logic;
  /** The position of the bar, and of its ends. The symbol starts there, at `y`. */
  x: number;
  y: number;
  top: number;
  bottom: number;
}

export interface LogicLayout {
  inputs: InputNode[];
  gates: GateNode[];
  wires: Wire[];
  width: number;
  height: number;
  output: { x: number; y: number };
}

export const INPUT_WIDTH = 300;
export const ROW_HEIGHT = 40;
export const GATE_WIDTH = 40;
const COLUMN_WIDTH = 76;
const FIRST_COLUMN = INPUT_WIDTH + 34;

interface Placed {
  /** The number of gates before it, which decides its column. */
  level: number;
  /** Where its output is. */
  x: number;
  y: number;
}

export function getLogicLayout(logic: Logic): LogicLayout {
  const inputs: InputNode[] = [];
  const gates: GateNode[] = [];
  const wires: Wire[] = [];

  const place = (item: Logic): Placed => {
    if (typeof item === 'string') {
      const y = (inputs.length + 0.5) * ROW_HEIGHT;
      inputs.push({ name: item, y });
      return { level: 0, x: INPUT_WIDTH, y };
    }

    const [type, ...children] = item as ['and' | 'or', ...Logic[]];
    const placed = children.map((child) => {
      const isNegated = Array.isArray(child) && child[0] === 'not';
      const source = isNegated ? (child[1] as Logic) : child;
      return { source, isNegated, ...place(source) };
    });

    const level = Math.max(...placed.map((child) => child.level)) + 1;
    const x = FIRST_COLUMN + (level - 1) * COLUMN_WIDTH;
    const top = placed[0].y;
    const bottom = placed[placed.length - 1].y;
    const y = (top + bottom) / 2;
    const gate = gates.length;
    gates.push({ type, logic: item, x, y, top, bottom });
    for (const child of placed) {
      wires.push({
        logic: child.source,
        isNegated: child.isNegated,
        x1: child.x,
        x2: x,
        y: child.y,
        gate,
      });
    }
    return { level, x: x + GATE_WIDTH, y };
  };

  // All the results have an AND or an OR, or are the same as other.
  const { x, y } = place(logic);
  const output = { x: x + 26, y };
  wires.push({
    logic,
    isNegated: false,
    x1: x,
    x2: output.x,
    y,
    gate: null,
  });

  return {
    inputs,
    gates,
    wires,
    width: output.x + 16,
    height: inputs.length * ROW_HEIGHT,
    output,
  };
}

/**
 * Which wires are the reason why the output does not have the desired value, in the same
 * order as in the layout. See `Interlocks.getCauses`.
 */
export function getBlockingWires(
  { gates, wires }: LogicLayout,
  interlocks: Interlocks,
  desired = true
) {
  const isBlocking = new Set<Logic>();
  const sources = new Map(gates.map((gate, index) => [index, gate.logic]));

  // Each wire is always after those that arrive to the gate where it starts.
  return wires
    .toReversed()
    .map((wire) => {
      const state = interlocks.evaluate(wire.logic);
      let result: boolean;
      if (wire.gate === null) {
        result = state !== desired;
      } else {
        const target = sources.get(wire.gate) as Logic;
        const input = wire.isNegated && state !== undefined ? !state : state;
        result =
          isBlocking.has(target) && input === interlocks.evaluate(target);
      }
      if (result && typeof wire.logic !== 'string') isBlocking.add(wire.logic);
      return result;
    })
    .toReversed();
}
