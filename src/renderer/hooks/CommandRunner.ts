/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: CommandRunner.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export type CommandState = 'idle' | 'running' | 'error';

export interface CommandRun {
  /** Sends the command. Returns whether it succeeded. */
  send: () => Promise<boolean>;
  /**
   * Called before sending the command, which is only sent if it returns `true`. With
   * `false` it is shown as failed, and with `null` as cancelled.
   */
  before?: () => boolean | null | Promise<boolean | null>;
}

/** Runs a command, but never more than once at the same time. */
export default class CommandRunner {
  state: CommandState = 'idle';

  /** Changes each time that the command is run or cancelled. */
  private generation = 0;

  private readonly listeners = new Set<() => void>();

  async run({ send, before }: CommandRun) {
    if (this.state === 'running') return;

    this.generation += 1;
    const { generation } = this;
    this.setState('running');

    let state: CommandState;
    try {
      const proceed = before ? await before() : true;
      // The user may have cancelled it in the meantime.
      if (generation !== this.generation) return;

      if (proceed === null) state = 'idle';
      else state = proceed && (await send()) ? 'idle' : 'error';
    } catch (error) {
      console.error(error);
      state = 'error';
    }

    if (generation === this.generation) this.setState(state);
  }

  /** Stops waiting for the command. If it was not sent yet, it will not be. */
  cancel() {
    this.generation += 1;
    this.setState('idle');
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private setState(state: CommandState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}
