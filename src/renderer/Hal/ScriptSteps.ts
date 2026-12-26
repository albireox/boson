/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ScriptSteps.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Reply } from 'renderer/api';

/** Commands whose replies are kept. */
const MAX_COMMANDS = 100;

interface Output {
  steps: string[];
  done: boolean;
  resolve?: (steps: string[]) => void;
}

/**
 * Collects the steps that `hal script get-steps` outputs. The result of the command does
 * not include them, and they may arrive after it.
 */
export class ScriptSteps {
  private readonly outputs = new Map<string, Output>();

  add(replies: readonly Reply[]) {
    for (const { sender, code, commandId, keywords } of replies) {
      if (sender !== 'hal' || commandId === null) continue;

      const text = code === 'i' ? keywords.text : undefined;
      if (text) this.get(commandId).steps.push(...text.map(String));

      if (code === ':') {
        const output = this.get(commandId);
        output.done = true;
        output.resolve?.(output.steps);
      }
    }
  }

  /** The steps output by a command, once all its replies have been received. */
  wait(commandId: string) {
    const output = this.get(commandId);
    if (output.done) return Promise.resolve(output.steps);
    return new Promise<string[]>((resolve) => {
      output.resolve = resolve;
    });
  }

  private get(commandId: string) {
    let output = this.outputs.get(commandId);
    if (!output) {
      output = { steps: [], done: false };
      this.outputs.set(commandId, output);
      if (this.outputs.size > MAX_COMMANDS) {
        this.outputs.delete(this.outputs.keys().next().value as string);
      }
    }
    return output;
  }
}
