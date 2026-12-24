/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: CommandRunner.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it, vi } from 'vite-plus/test';
import CommandRunner from './CommandRunner';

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
