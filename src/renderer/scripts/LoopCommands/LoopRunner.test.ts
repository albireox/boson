/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: LoopRunner.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { CommandResult } from 'renderer/api';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vite-plus/test';
import LoopRunner from './LoopRunner';
import parseLoop from './parseLoop';

const OK: CommandResult = {
  commandId: 'a',
  succeeded: true,
  error: null,
  rejected: false,
};
const FAILED: CommandResult = { ...OK, succeeded: false };
const OPTIONS = { cycles: 2, stopOnFailure: true };
const { steps } = parseLoop('tcc status\nboss status');

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** A runner in which the commands finish when `answer` is called. */
function createRunner() {
  const sent: string[] = [];
  let resolve: (result: CommandResult) => void = () => {};
  const runner = new LoopRunner((command) => {
    sent.push(command);
    return new Promise((done) => {
      resolve = done;
    });
  });
  const answer = async (result = OK) => {
    resolve(result);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { runner, sent, answer };
}

describe('LoopRunner', () => {
  it('sends the commands in order, one at a time', async () => {
    const { runner, sent, answer } = createRunner();
    void runner.start(steps, OPTIONS);
    // It is already running.
    void runner.start(steps, OPTIONS);
    expect(sent).toEqual(['tcc status']);

    await answer();
    expect(sent).toEqual(['tcc status', 'boss status']);
    expect(runner.getState()).toMatchObject({ cycle: 1, line: 1 });
    await answer();
    expect(runner.getState()).toMatchObject({ cycle: 2, line: 0 });
    await answer();
    await answer();
    expect(sent).toHaveLength(4);
    expect(runner.getState()).toMatchObject({
      state: 'idle',
      line: null,
      outcome: { text: 'Finished 2 cycles', succeeded: true },
    });
  });

  it('stops if a command fails', async () => {
    const { runner, sent, answer } = createRunner();
    void runner.start(steps, OPTIONS);
    await answer(FAILED);
    expect(sent).toHaveLength(1);
    expect(runner.getState().outcome).toEqual({
      text: 'Stopped in cycle 1: tcc status failed',
      succeeded: false,
      reason: 'tcc status failed',
    });
    expect(runner.getState().entries[0].state).toBe('failed');
  });

  it('can continue if a command fails', async () => {
    const { runner, sent, answer } = createRunner();
    void runner.start(steps, { cycles: 1, stopOnFailure: false });
    await answer(FAILED);
    expect(sent).toHaveLength(2);
  });

  it('always stops if the result is not known', async () => {
    const { runner, sent, answer } = createRunner();
    void runner.start(steps, { cycles: 1, stopOnFailure: false });
    await answer({ ...FAILED, error: 'the connection was lost' });
    expect(sent).toHaveLength(1);
    expect(runner.getState().outcome?.text).toContain(
      'the connection was lost'
    );
  });

  it('stops if the command cannot be sent', async () => {
    const runner = new LoopRunner(() => Promise.reject('not connected'));
    await runner.start(steps, { cycles: 1, stopOnFailure: false });
    expect(runner.getState()).toMatchObject({
      state: 'idle',
      outcome: { text: 'Stopped in cycle 1: not connected' },
      entries: [{ error: 'not connected' }],
    });
  });

  it('waits for the last command when the user stops it', async () => {
    const { runner, sent, answer } = createRunner();
    void runner.start(steps, OPTIONS);
    runner.stop('by the user');
    expect(runner.getState().state).toBe('stopping');
    await answer();
    expect(sent).toHaveLength(1);
    expect(runner.getState()).toMatchObject({
      state: 'idle',
      outcome: { text: 'Stopped in cycle 1: by the user' },
      entries: [{ state: 'succeeded' }],
    });
  });

  it('can stop without waiting for the last command', async () => {
    const { runner, sent, answer } = createRunner();
    void runner.start(steps, OPTIONS);
    runner.stop('by the user');
    runner.stop('by the user');
    expect(runner.getState()).toMatchObject({
      state: 'idle',
      entries: [{ state: 'stopped' }],
    });
    // The answer to the last command does not continue the loop.
    await answer();
    expect(sent).toHaveLength(1);
    expect(runner.getState().entries[0].state).toBe('stopped');
  });

  it('waits, and can stop while it does', async () => {
    const { runner, sent } = createRunner();
    const loop = parseLoop('wait 5\ntcc status').steps;
    void runner.start(loop, OPTIONS);
    await vi.advanceTimersByTimeAsync(4900);
    expect(sent).toHaveLength(0);
    runner.stop('by the user');
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(0);
    expect(runner.getState().state).toBe('idle');

    void runner.start(loop, OPTIONS);
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(1);
  });

  it('keeps the entry of the command that is running', async () => {
    const { runner, answer } = createRunner();
    void runner.start(steps, OPTIONS);
    await answer();
    runner.clear();
    expect(runner.getState().entries.map(({ text }) => text)).toEqual([
      'boss status',
    ]);
  });
});
