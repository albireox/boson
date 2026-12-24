/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useCommand.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import CommandRunner, {
  type CommandRun,
  type CommandState,
} from './CommandRunner';
import useFeedback from './useFeedback';

export interface CommandOptions {
  /** The command, `<actor> <command>`. */
  command: string;
  /** Command that stops this one. */
  abortCommand?: string;
  /**
   * Called after the user clicks. The command is only sent if it returns `true`. With
   * `false` it is shown as failed, and with `null` as cancelled.
   */
  before?: CommandRun['before'];
  /** Ask before sending the command. */
  requireConfirmation?: boolean;
  /**
   * Whether the actor reports that it is running the command, which may have been sent by
   * someone else.
   */
  isRunning?: boolean;
}

/**
 * Handles a button that sends a command. `onClick` sends it or, if it is running, asks
 * whether to cancel it.
 */
export default function useCommand(options: CommandOptions) {
  const {
    command,
    abortCommand,
    before,
    requireConfirmation = false,
    isRunning = false,
  } = options;

  const { confirm, send } = useFeedback();
  const [runner] = React.useState(() => new CommandRunner());
  const localState = React.useSyncExternalStore(
    runner.subscribe,
    () => runner.state
  );
  const state: CommandState = isRunning ? 'running' : localState;

  // The state can change while the user reads the questions.
  const lastState = React.useRef(state);
  React.useEffect(() => {
    lastState.current = state;
  }, [state]);

  const cancel = async () => {
    const accepted = await confirm({
      title: 'Cancel command?',
      message: abortCommand
        ? `Do you want to cancel "${command}"? This sends "${abortCommand}".`
        : `Do you want to stop waiting for "${command}"? The actor will continue running it.`,
      accept: 'Yes',
      cancel: 'No',
    });
    if (!accepted || lastState.current !== 'running') return;

    runner.cancel();
    if (abortCommand) await send(abortCommand);
  };

  const start = async () => {
    if (requireConfirmation) {
      const accepted = await confirm({
        title: 'Run command?',
        message: `Do you want to run "${command}"?`,
        accept: 'Yes',
      });
      if (!accepted || lastState.current === 'running') return;
    }
    await runner.run({ send: () => send(command), before });
  };

  const onClick = () => {
    void (state === 'running' ? cancel() : start());
  };

  return { state, onClick };
}
