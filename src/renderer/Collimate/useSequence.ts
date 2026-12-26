/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useSequence.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { sendCommand } from 'renderer/api';
import CommandRunner from 'renderer/hooks/CommandRunner';
import { runSequence, type SequenceFailure } from './commands';

/** Runs a sequence of commands, never more than once at the same time. */
export default function useSequence() {
  const [runner] = React.useState(() => new CommandRunner());
  const state = React.useSyncExternalStore(
    runner.subscribe,
    () => runner.state
  );
  const [failure, setFailure] = React.useState<SequenceFailure | null>(null);
  // The commands that are running, since the form can change in the meantime.
  const [sent, setSent] = React.useState<string[] | null>(null);

  const run = (commands: string[]) => {
    void runner.run({
      send: async () => {
        setFailure(null);
        setSent(commands);
        const result = await runSequence(commands, (command) =>
          sendCommand(command)
        );
        setFailure(result);
        setSent(null);
        return result === null;
      },
    });
  };

  return {
    running: state === 'running',
    failure,
    sent,
    run,
    dismiss: () => setFailure(null),
  };
}

export type Sequence = ReturnType<typeof useSequence>;
