/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: sequence.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { CommandResult } from 'renderer/api';

export interface Sequence {
  dither: () => string | null;
  expose: () => string;
  send: (command: string) => Promise<CommandResult>;
  isCancelled: () => boolean;
  onMessage: (message: string) => void;
}

/** Moves the dither, if needed, and exposes. It stops if a command fails. */
export async function runSequence(sequence: Sequence) {
  const { send, isCancelled, onMessage } = sequence;

  const run = async (command: string) => {
    onMessage(`${command} running`);
    const result = await send(command);
    if (!result.succeeded) {
      throw new Error(result.error ?? 'Exposure command failed');
    }
  };

  try {
    // Both before sending anything, so that nothing moves if the options are wrong.
    const dither = sequence.dither();
    const expose = sequence.expose();

    if (dither) {
      await run(dither);
      onMessage('dither finished');
    }
    if (isCancelled()) {
      onMessage('Exposure sequence cancelled');
      return;
    }

    await run(expose);
    onMessage(
      isCancelled()
        ? 'Cancel was requested; expose command finished'
        : 'expose finished'
    );
  } catch (error) {
    onMessage(error instanceof Error ? error.message : String(error));
  }
}
