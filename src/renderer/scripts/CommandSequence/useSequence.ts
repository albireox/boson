/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: useSequence.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { sendCommand } from 'renderer/api';
import { useConnectionStatus } from 'renderer/hooks';
import LoopRunner from 'renderer/scripts/LoopCommands/LoopRunner';
import parseLoop from 'renderer/scripts/LoopCommands/parseLoop';

interface RunOptions {
  /** Identifies what the user selected, to know if the results are still for it. */
  id: string;
  /** Whether to stop if an actor fails a command. */
  stopOnFailure: boolean;
}

/**
 * Sends commands one after the other. `wait <seconds>` is a pause. It stops if the
 * connection is lost, and never continues in other one.
 */
export default function useSequence() {
  const [runner] = React.useState(() => new LoopRunner(sendCommand));
  const { state, entries, outcome } = React.useSyncExternalStore(
    runner.subscribe,
    runner.getState
  );
  const [sent, setSent] = React.useState<{
    id: string;
    commands: readonly string[];
  } | null>(null);

  const status = useConnectionStatus();
  const connectedAt = status?.state === 'connected' ? status.connectedAt : null;
  React.useEffect(
    () => () => {
      if (connectedAt !== null) runner.stop('the connection was lost');
    },
    [connectedAt, runner]
  );

  const run = (
    commands: readonly string[],
    { id, stopOnFailure }: RunOptions
  ) => {
    if (runner.getState().state !== 'idle') return;
    // The results of the previous ones.
    runner.clear();
    setSent({ id, commands });
    const { steps } = parseLoop(commands.join('\n'));
    void runner.start(steps, { cycles: 1, stopOnFailure });
  };

  return {
    state,
    entries,
    outcome,
    sent,
    /** `null` if it is not connected. */
    connectedAt,
    run,
    /** Does not send any more commands. The second time it does not wait for the last. */
    stop: () => runner.stop('by the user'),
  };
}
