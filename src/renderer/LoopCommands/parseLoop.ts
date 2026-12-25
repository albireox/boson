/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: parseLoop.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export type Step =
  | { kind: 'command'; line: number; command: string }
  | { kind: 'wait'; line: number; seconds: number };

export interface LoopError {
  /** From zero. */
  line: number;
  message: string;
}

/** One day. The timers of the browser do not work with much longer times. */
const MAX_WAIT = 86_400;

/**
 * Reads the commands, one for each line. The empty lines and those that start with `#`
 * are ignored. `wait <seconds>` is a pause, also written as `tui wait`, as in STUI.
 */
export default function parseLoop(text: string) {
  const steps: Step[] = [];
  const errors: LoopError[] = [];

  text.split(/\r?\n/).forEach((raw, line) => {
    const command = raw.trim();
    if (command === '' || command.startsWith('#')) return;

    const wait = /^(?:tui\s+)?wait(?:\s+(.*))?$/i.exec(command);
    if (wait) {
      const seconds = wait[1] ? Number(wait[1]) : NaN;
      if (seconds > 0 && seconds <= MAX_WAIT) {
        steps.push({ kind: 'wait', line, seconds });
      } else {
        errors.push({
          line,
          message: `expected a time from 0 to ${MAX_WAIT} s`,
        });
      }
      return;
    }

    // The same requirements as in the back-end, to not find them halfway through.
    const actor = command.split(/\s/, 1)[0];
    if (actor === command) {
      errors.push({ line, message: 'expected an actor and a command' });
    } else if (/[.*#]/.test(actor)) {
      errors.push({ line, message: `invalid actor name "${actor}"` });
    } else {
      steps.push({ kind: 'command', line, command });
    }
  });

  return { steps, errors };
}

/** The number of cycles written by the user, or `undefined` if it is not valid. */
export function parseCycles(text: string, max: number) {
  const cycles = /^\s*\d+\s*$/.test(text) ? Number(text) : 0;
  return cycles >= 1 && cycles <= max ? cycles : undefined;
}
