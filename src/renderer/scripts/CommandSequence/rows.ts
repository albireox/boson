/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: rows.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { LoopEntry } from 'renderer/scripts/LoopCommands/LoopRunner';

export interface SequenceRow {
  text: string;
  /** Missing if it has not been sent. */
  state?: LoopEntry['state'];
  duration?: number;
  error?: string;
}

/** The commands of a sequence, with the result of those that have been sent. */
export function getRows(
  commands: readonly string[],
  entries: readonly LoopEntry[]
): SequenceRow[] {
  return commands.map((command, index) => {
    const wait = /^wait (\S+)$/.exec(command);
    const text = wait ? `Wait ${wait[1]} s` : command;
    const { state, duration, error } = entries[index] ?? {};
    return { text, state, duration, error };
  });
}
