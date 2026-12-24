/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: hooks.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it, vi } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import CommandRunner from './CommandRunner';
import isExposing from './exposing';

function keyword(value: string): Keyword {
  return {
    id: 1,
    date: 1,
    name: '',
    values: [value],
    commander: null,
    code: 'i',
  };
}

describe('CommandRunner', () => {
  it('does not send a command twice', async () => {
    const runner = new CommandRunner();
    let finish: (succeeded: boolean) => void = () => {};
    const send = vi.fn(
      () => new Promise<boolean>((resolve) => (finish = resolve))
    );

    const running = runner.run({ send });
    void runner.run({ send });
    expect(runner.state).toBe('running');
    await Promise.resolve();
    finish(false);
    await running;
    expect(runner.state).toBe('error');
    expect(send).toHaveBeenCalledOnce();
  });

  it.each([
    [true, 1, 'idle'],
    [false, 0, 'error'],
    [null, 0, 'idle'],
  ])('waits for the check (%s)', async (result, sent, state) => {
    const runner = new CommandRunner();
    const send = vi.fn(() => Promise.resolve(true));
    const before = async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      expect(send).not.toHaveBeenCalled();
      return result;
    };
    await runner.run({ send, before });
    expect(send).toHaveBeenCalledTimes(sent);
    expect(runner.state).toBe(state);
  });

  it('does not send a command if the check fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const runner = new CommandRunner();
    const send = vi.fn(() => Promise.resolve(true));
    await runner.run({ send, before: () => Promise.reject(new Error('no')) });
    expect(send).not.toHaveBeenCalled();
    expect(runner.state).toBe('error');
  });

  it('does not send a command cancelled during the check', async () => {
    const runner = new CommandRunner();
    const send = vi.fn(() => Promise.resolve(false));
    const running = runner.run({ send, before: () => Promise.resolve(true) });
    runner.cancel();
    await running;
    expect(send).not.toHaveBeenCalled();
    expect(runner.state).toBe('idle');
  });
});

describe('isExposing', () => {
  const boss = (state: string, readingOk?: boolean) =>
    isExposing(
      { boss: keyword(state), yao: keyword('EXPOSING'), apogee: undefined },
      'APO',
      { readingOk }
    );
  const yao = (state: string, readingOk?: boolean) =>
    isExposing(
      { boss: keyword('EXPOSING'), yao: keyword(state), apogee: undefined },
      'LCO',
      { readingOk }
    );

  it('uses the spectrograph of each observatory', () => {
    expect(boss('IDLE')).toBe(false);
    expect(boss('INTEGRATING')).toBe(true);
    expect(boss('READING')).toBe(false);
    expect(boss('READING', false)).toBe(true);
    expect(yao('IDLE,POWERGOOD')).toBe(false);
    expect(yao('IDLE,READOUT_PENDING')).toBe(true);
    expect(yao('READING')).toBe(false);
    expect(yao('READING', false)).toBe(true);
    expect(yao('EXPOSING')).toBe(true);
  });

  it('can check a single camera', () => {
    const states = {
      boss: keyword('IDLE'),
      yao: undefined,
      apogee: keyword('Exposing'),
    };
    expect(isExposing(states, 'APO')).toBe(true);
    expect(isExposing(states, 'APO', { camera: 'boss' })).toBe(false);
    expect(isExposing(states, 'APO', { camera: 'apogee' })).toBe(true);
    expect(
      isExposing({ boss: undefined, yao: undefined, apogee: undefined }, 'APO')
    ).toBe(false);
  });
});
