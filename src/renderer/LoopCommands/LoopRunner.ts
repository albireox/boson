/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: LoopRunner.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { CommandResult } from 'renderer/api';
import type { Step } from './parseLoop';

export interface LoopEntry {
  id: number;
  /** UNIX time, in milliseconds. */
  date: number;
  cycle: number;
  text: string;
  state: 'running' | 'succeeded' | 'failed' | 'stopped';
  /** In milliseconds, when it is done. */
  duration?: number;
  error?: string;
}

export interface LoopState {
  /** While stopping it only waits for the last command that it sent. */
  state: 'idle' | 'running' | 'stopping';
  cycle: number;
  cycles: number;
  /** The line that is running. */
  line: number | null;
  /** How the last loop ended. */
  outcome: { text: string; succeeded: boolean; reason?: string } | null;
  /** Oldest first. */
  entries: readonly LoopEntry[];
}

interface LoopOptions {
  cycles: number;
  /** Whether to stop if an actor fails a command. */
  stopOnFailure: boolean;
}

const MAX_ENTRIES = 500;

function getMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Sends commands in order, several times. It waits until each one is done, and never sends
 * one again if it is not known what happened with it.
 */
export default class LoopRunner {
  private readonly send: (command: string) => Promise<CommandResult>;

  private state: LoopState = {
    state: 'idle',
    cycle: 0,
    cycles: 0,
    line: null,
    outcome: null,
    entries: [],
  };

  /** Changes when it stops, so that the previous loop does not continue. */
  private generation = 0;

  private lastId = 0;

  private stopReason = '';

  private endWait: (() => void) | null = null;

  private readonly listeners = new Set<() => void>();

  constructor(send: (command: string) => Promise<CommandResult>) {
    this.send = send;
  }

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  async start(steps: readonly Step[], { cycles, stopOnFailure }: LoopOptions) {
    if (this.state.state !== 'idle' || steps.length === 0) return;

    this.generation += 1;
    const { generation } = this;
    this.stopReason = '';
    this.update({ state: 'running', cycles, cycle: 1, outcome: null });

    for (let cycle = 1; cycle <= cycles; cycle += 1) {
      for (const step of steps) {
        this.update({ cycle, line: step.line });
        const problem =
          step.kind === 'wait'
            ? await this.wait(step.seconds, cycle)
            : await this.run(step.command, cycle, stopOnFailure);
        // The user did not want to wait for the last command.
        if (generation !== this.generation) return;

        const reason = this.stopReason || problem;
        if (reason) {
          this.finish(`Stopped in cycle ${cycle}: ${reason}`, false, reason);
          return;
        }
      }
    }
    this.finish(
      `Finished ${cycles} ${cycles === 1 ? 'cycle' : 'cycles'}`,
      true
    );
  }

  /**
   * Does not send any more commands. The actor continues with the last one, so it waits
   * for it, unless this is called again.
   */
  stop(reason: string) {
    if (this.state.state === 'stopping') {
      const entries = this.state.entries.map((entry) =>
        entry.state === 'running'
          ? {
              ...entry,
              state: 'stopped' as const,
              error: 'did not wait for it',
            }
          : entry
      );
      this.update({ entries });
      this.finish(
        `Stopped in cycle ${this.state.cycle}: ${this.stopReason}`,
        false,
        this.stopReason
      );
    } else if (this.state.state === 'running') {
      this.stopReason = reason;
      this.update({ state: 'stopping' });
      this.endWait?.();
    }
  }

  clear() {
    this.update({
      entries: this.state.entries.filter(({ state }) => state === 'running'),
      outcome: null,
    });
  }

  private finish(text: string, succeeded: boolean, reason?: string) {
    this.generation += 1;
    const outcome = { text, succeeded, reason };
    this.update({ state: 'idle', line: null, outcome });
  }

  /** Returns why the loop has to stop, if it does. */
  private async run(command: string, cycle: number, stopOnFailure: boolean) {
    const finishEntry = this.addEntry(command, cycle);
    try {
      const { succeeded, error } = await this.send(command);
      finishEntry(succeeded ? 'succeeded' : 'failed', error ?? undefined);
      // These are not from the actor. For example, the connection was lost.
      if (error) return error;
      return !succeeded && stopOnFailure ? `${command} failed` : '';
    } catch (error) {
      const message = getMessage(error);
      finishEntry('failed', message);
      return message;
    }
  }

  private async wait(seconds: number, cycle: number) {
    const finishEntry = this.addEntry(`wait ${seconds}`, cycle);
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, seconds * 1000);
      this.endWait = () => {
        clearTimeout(timer);
        resolve();
      };
    });
    this.endWait = null;
    finishEntry(this.stopReason ? 'stopped' : 'succeeded');
    return '';
  }

  private addEntry(text: string, cycle: number) {
    this.lastId += 1;
    const id = this.lastId;
    const date = Date.now();
    const entry: LoopEntry = { id, date, cycle, text, state: 'running' };
    this.update({
      entries: [...this.state.entries, entry].slice(-MAX_ENTRIES),
    });

    const { generation } = this;
    return (state: LoopEntry['state'], error?: string) => {
      if (generation !== this.generation) return;
      const duration = Date.now() - date;
      this.update({
        entries: this.state.entries.map((item) =>
          item.id === id ? { ...item, state, error, duration } : item
        ),
      });
    };
  }

  private update(changes: Partial<LoopState>) {
    this.state = { ...this.state, ...changes };
    this.listeners.forEach((listener) => listener());
  }
}
