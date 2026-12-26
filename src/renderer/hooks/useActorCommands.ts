/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useActorCommands.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { sendCommand } from 'renderer/api';
import useNow from './useNow';

/** Time after which an actor is not expected to answer, in milliseconds. */
const TIMEOUT = 10_000;

export interface ActorResult {
  command: string;
  /** `late` is still waiting, but for too long. */
  state: 'waiting' | 'late' | 'succeeded' | 'failed';
  /** In milliseconds. */
  duration?: number;
  /** Why it failed, if boson knows. */
  error?: string;
  sentAt: number;
}

/** Sends a command to several actors at the same time, and keeps the last results. */
export default function useActorCommands() {
  const [results, setResults] = React.useState<
    ReadonlyMap<string, ActorResult>
  >(new Map());
  const lastRun = React.useRef(0);

  const isWaiting = [...results.values()].some(
    ({ state }) => state === 'waiting'
  );
  const now = useNow(isWaiting ? 500 : null);
  if ([...results.values()].some((result) => isLate(result, now))) {
    setResults(
      new Map(
        [...results].map(([actor, result]) => [
          actor,
          isLate(result, now) ? { ...result, state: 'late' } : result,
        ])
      )
    );
  }

  /** The commands for each actor. */
  const run = (commands: ReadonlyMap<string, string>) => {
    lastRun.current += 1;
    const id = lastRun.current;
    const sentAt = Date.now();
    setResults(
      new Map(
        [...commands].map(([actor, command]) => [
          actor,
          { command, state: 'waiting', sentAt },
        ])
      )
    );

    commands.forEach((command, actor) => {
      const finish = (succeeded: boolean, error?: string) => {
        // The answer to a previous command.
        if (id !== lastRun.current) return;
        const duration = Date.now() - sentAt;
        const state = succeeded ? 'succeeded' : 'failed';
        setResults((current) =>
          new Map(current).set(actor, {
            command,
            state,
            duration,
            error,
            sentAt,
          })
        );
      };
      sendCommand(command).then(
        ({ succeeded, error }) => finish(succeeded, error ?? undefined),
        (error: unknown) =>
          finish(false, error instanceof Error ? error.message : String(error))
      );
    });
  };

  return { results, isWaiting, run };
}

function isLate({ state, sentAt }: ActorResult, now: number) {
  return state === 'waiting' && now - sentAt > TIMEOUT;
}
