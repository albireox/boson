/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: evaluate.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { parseStatusWord } from 'renderer/keywords';
import { BITS, type Logic, RESULTS } from './logic';

/** Undefined if it is not known, for example if the MCP has not sent it. */
export type State = boolean | undefined;

/** The values of all the bits that are known. */
export function readBits(
  keywords: Readonly<Record<string, Keyword | undefined>>,
  isCurrent: (keyword: Keyword | undefined) => boolean = () => true
) {
  const words = new Map<string, number | undefined>();
  for (const [name, keyword] of Object.entries(keywords)) {
    if (!keyword || !isCurrent(keyword)) continue;
    words.set(name, parseStatusWord(keyword.values[0]));
  }

  const values = new Map<string, boolean>();
  for (const [name, { keyword, bit }] of BITS) {
    const word = words.get(`mcp.${keyword}`);
    // The bitwise operators only work with signed numbers.
    if (word !== undefined) {
      values.set(name, Math.floor(word / 2 ** bit) % 2 === 1);
    }
  }
  return values;
}

/** The value of a gate, which can be known even if some of its inputs are not. */
function combine(gate: 'and' | 'or', states: State[]): State {
  const decisive = gate === 'or';
  if (states.includes(decisive)) return decisive;
  return states.includes(undefined) ? undefined : !decisive;
}

/** Something that prevents a result from having the desired value. */
export interface Cause {
  name: string;
  /** If it is not known it may be, or not, one of the causes. */
  state: State;
  /** The results that lead to it, from the first one. */
  path: string[];
}

/** They are not the reason why something is not allowed, but a way to allow it. */
function isBypass(name: string) {
  return /^e_stop_byp_sw$|_bypass_sw$|_byp$/.test(name);
}

/** The state of the interlocks for some values of the bits. */
export class Interlocks {
  private readonly bits: ReadonlyMap<string, boolean>;

  private readonly cache = new Map<string, State>();

  constructor(bits: ReadonlyMap<string, boolean>) {
    this.bits = bits;
  }

  /** The state of a bit or a result. What the PLC says is better than its logic. */
  getState(name: string): State {
    const value = this.bits.get(name);
    if (value !== undefined) return value;
    const result = RESULTS.get(name);
    if (!result) return undefined;
    if (!this.cache.has(name)) {
      this.cache.set(name, this.evaluate(result.logic));
    }
    return this.cache.get(name);
  }

  evaluate(logic: Logic): State {
    if (typeof logic === 'string') return this.getState(logic);
    const [gate, ...inputs] = logic;
    const states = (inputs as Logic[]).map((input) => this.evaluate(input));
    if (gate === 'not') {
      return states[0] === undefined ? undefined : !states[0];
    }
    return combine(gate, states);
  }

  /**
   * The bits because of which a result does not have the value that it should. As in STUI
   * (`show_root_cause` in logic.tcl), only through the inputs that matter.
   */
  getCauses(name: string, desired = true): Cause[] {
    const causes = new Map<string, Cause>();
    this.findCauses(name, desired, [], causes);
    const all = [...causes.values()];
    const direct = all.filter((cause) => !isBypass(cause.name));
    return direct.length > 0 ? direct : all;
  }

  private findCauses(
    logic: Logic,
    desired: boolean,
    path: string[],
    causes: Map<string, Cause>
  ) {
    const state = this.evaluate(logic);
    if (state === desired) return;

    if (typeof logic !== 'string') {
      const [gate, ...inputs] = logic;
      for (const input of inputs as Logic[]) {
        // The inputs that are like the output of an AND or OR are what decides it.
        const inputState = this.evaluate(input);
        if (gate === 'not') this.findCauses(input, !desired, path, causes);
        else if (inputState === state) {
          this.findCauses(input, desired, path, causes);
        }
      }
      return;
    }

    if (causes.has(logic) || path.includes(logic)) return;
    const result = RESULTS.get(logic);
    // The PLC may know something that is not in the logic.
    if (result && this.evaluate(result.logic) === state) {
      this.findCauses(result.logic, desired, [...path, logic], causes);
    } else {
      causes.set(logic, { name: logic, state, path });
    }
  }
}
