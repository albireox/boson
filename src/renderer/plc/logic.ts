/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: logic.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The interlocks at APO, which are in the PLC. The MCP sends the state of its inputs and
// outputs in the `mcp.ab_*` keywords, 32 of them in each one.

import data from './logic.json';

/** The name of a bit or a result, or a gate with its inputs. `not` has only one. */
export type Logic = string | ['and' | 'or' | 'not', ...Logic[]];

export interface Bit {
  /** The keyword with its value, without the actor. */
  keyword: string;
  /** The position in the keyword. The first one is the least significant. */
  bit: number;
  description: string;
}

/** Something that depends on other bits and results. */
export interface Result {
  description: string;
  logic: Logic;
}

export const BITS = new Map<string, Bit>(Object.entries(data.bits));

export const RESULTS = new Map(
  Object.entries(data.results as unknown as Record<string, Result>)
);

/** All the names, in alphabetical order. The MCP also sends the value of some results. */
export const NAMES = [...new Set([...BITS.keys(), ...RESULTS.keys()])].sort();

export const PLC_KEYWORDS = [
  ...new Set([...BITS.values()].map(({ keyword }) => `mcp.${keyword}`)),
];

export function getDescription(name: string) {
  return RESULTS.get(name)?.description || BITS.get(name)?.description || '';
}

/** The names of the inputs, without repeating them. */
export function getInputs(logic: Logic): string[] {
  if (typeof logic === 'string') return [logic];
  const [, ...inputs] = logic;
  return [...new Set((inputs as Logic[]).flatMap(getInputs))];
}

/** The results that are not part of others, starting with the most important ones. */
const ROOTS = [
  'azimuth',
  'altitude',
  'rotator',
  'instrument_changes',
  'ff_screen_open_ok',
  'audio_warning_1',
];

/**
 * The shortest list of results, each one an input of the previous one, that ends in the one
 * with this name or, if it is a bit, in one that uses it. Undefined if nothing uses it.
 */
export function getPath(name: string): string[] | undefined {
  let paths = ROOTS.map((root) => [root]);
  const visited = new Set<string>();

  while (paths.length > 0) {
    const next: string[][] = [];
    for (const path of paths) {
      const last = path[path.length - 1];
      if (last === name) return path;
      if (visited.has(last)) continue;
      visited.add(last);
      const result = RESULTS.get(last);
      const inputs = result ? getInputs(result.logic) : [];
      if (inputs.includes(name) && !RESULTS.has(name)) return path;
      next.push(
        ...inputs
          .filter((input) => RESULTS.has(input))
          .map((input) => [...path, input])
      );
    }
    paths = next;
  }
  return undefined;
}

/** The names of the signals with all the words in their name or description. */
export function searchSignals(text: string) {
  const words = text.trim().toLowerCase().split(/\s+/);
  return NAMES.filter((name) => {
    const signal = `${name} ${getDescription(name)}`.toLowerCase();
    return words.every((word) => signal.includes(word));
  });
}

/** The keyword and the bit in it. Undefined if the PLC does not have the signal. */
export function getAddress(name: string) {
  const bit = BITS.get(name);
  return bit && `${bit.keyword}, ${bit.bit}`;
}

/** The MCP reports everything that it knows. It does not change anything. */
export const STATUS_COMMAND = 'mcp info';
