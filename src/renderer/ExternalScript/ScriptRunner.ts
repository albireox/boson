/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ScriptRunner.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Script, ScriptContext } from 'boson-script';
import type { CommandResult } from 'renderer/api';

export interface ScriptMessage {
  id: number;
  /** UNIX time, in milliseconds. */
  date: number;
  text: string;
  kind: 'message' | 'command' | 'error';
}

export interface ScriptState {
  /** While stopping it waits for the last command, since the actor continues with it. */
  state: 'idle' | 'running' | 'stopping';
  dryRun: boolean;
  /** Oldest first. */
  messages: readonly ScriptMessage[];
}

interface Backend {
  send: (command: string) => Promise<CommandResult>;
  /** Fails if the script cannot send a command. For the dry runs. */
  check: (command: string) => Promise<void>;
  sleep: (duration: number) => Promise<void>;
  /** The last values of a keyword. */
  getValues: (name: string) => readonly unknown[];
}

const MAX_MESSAGES = 1000;

/** Each time that the script runs. */
class Run {
  /** Why it has to stop. */
  reason: string | null = null;

  /** Rejected when it has to stop. */
  readonly stopped: Promise<never>;

  private reject!: (error: Error) => void;

  constructor() {
    this.stopped = new Promise((_, reject) => {
      this.reject = reject;
    });
    // It is not an error if nothing is waiting for it.
    this.stopped.catch(() => {});
  }

  stop(reason: string) {
    this.reason ??= reason;
    this.reject(new Error(this.reason));
  }

  check() {
    if (this.reason !== null) throw new Error(this.reason);
  }
}

function getMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Runs an external script. It never sends a command again, or any after the script has to
 * stop.
 */
export default class ScriptRunner {
  private readonly backend: Backend;

  private state: ScriptState = { state: 'idle', dryRun: false, messages: [] };

  private current: Run | null = null;

  private lastId = 0;

  private readonly listeners = new Set<() => void>();

  constructor(backend: Backend) {
    this.backend = backend;
  }

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  async start(
    script: Script,
    parameters: Record<string, number | string>,
    dryRun: boolean
  ) {
    if (this.current) return;
    const run = new Run();
    this.current = run;
    this.update({ state: 'running', dryRun });
    this.log(dryRun ? 'Started a dry run' : 'Started');

    let error: string | null = null;
    try {
      await script.run(this.getContext(run, script, dryRun), parameters);
    } catch (problem) {
      error = getMessage(problem);
    }
    // The user did not want to wait for it.
    if (this.current !== run) return;

    // The script may have ignored that it had to stop.
    error = run.reason ?? error;
    // Something that it did not wait for cannot continue.
    run.stop('the script has finished');
    this.finish(error);
  }

  /**
   * Stops the script once the command that it is running, if any, is done. If it is called
   * again it does not wait for it.
   */
  stop(reason: string) {
    const run = this.current;
    if (!run) return;
    if (this.state.state === 'stopping') {
      this.finish(`${run.reason}, without waiting for the last command`);
      return;
    }
    this.update({ state: 'stopping' });
    run.stop(reason);
  }

  private finish(error: string | null) {
    this.current = null;
    this.update({ state: 'idle' });
    if (error === null) this.log('Finished');
    else this.log(`Stopped: ${error}`, 'error');
  }

  private getContext(run: Run, script: Script, dryRun: boolean): ScriptContext {
    return {
      dryRun,
      send: async (command) => {
        run.check();
        this.log(command, 'command');
        if (dryRun) {
          await this.backend.check(command);
          run.check();
          return;
        }
        const { succeeded, error } = await this.backend.send(command);
        run.check();
        if (!succeeded) throw new Error(error ?? `${command} failed`);
      },
      sleep: async (duration) => {
        run.check();
        if (!Number.isFinite(duration) || duration < 0) {
          throw new Error(`cannot wait ${duration} ms`);
        }
        await Promise.race([
          this.backend.sleep(Math.round(duration)),
          run.stopped,
        ]);
        run.check();
      },
      keyword: (name) => {
        run.check();
        if (!script.keywords?.includes(name)) {
          throw new Error(`${name} is not in the keywords of the script`);
        }
        return this.backend.getValues(name);
      },
      log: (message) => {
        run.check();
        this.log(message);
      },
    };
  }

  private log(text: string, kind: ScriptMessage['kind'] = 'message') {
    this.lastId += 1;
    const message = { id: this.lastId, date: Date.now(), text, kind };
    this.update({
      messages: [...this.state.messages, message].slice(-MAX_MESSAGES),
    });
  }

  private update(changes: Partial<ScriptState>) {
    this.state = { ...this.state, ...changes };
    this.listeners.forEach((listener) => listener());
  }
}
