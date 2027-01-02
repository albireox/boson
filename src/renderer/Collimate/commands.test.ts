/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: commands.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it, vi } from 'vite-plus/test';
import type { CommandResult } from 'renderer/api';
import {
  getComaFreeCommands,
  getExposeCommands,
  getDeltaRotation,
  isValidNumber,
  mayBeOffset,
  runSequence,
  getSlewCommand,
} from './commands';

const result = (succeeded: boolean, error: string | null = null) =>
  ({
    commandId: '1',
    succeeded,
    error,
    rejected: false,
  }) satisfies CommandResult;

describe('commands', () => {
  it('slews', () => {
    expect(getSlewCommand('180', '70', '7', '11')).toBe(
      'tcc track 180, 70 obs/pterr/rottype=object/rotang=0/magRange=(7, 11) '
    );
  });

  it('keeps the rotator in its range', () => {
    expect(getDeltaRotation(10, 0)).toBe(-100);
    expect(getDeltaRotation(10, -100)).toBe(160);
    expect(getDeltaRotation(0, -100)).toBe(170);
    expect(getDeltaRotation(0, 450)).toBe(0);
  });

  it('rotates and exposes', () => {
    expect(getExposeCommands(12.5, '30', '10')).toEqual([
      'tcc offset rotator -72.5 /computed',
      'tcc offset inst 0, -1.47 /pabsolute/computed',
      'fliswarm talk -n gfa5 expose 10',
      'tcc offset inst 0, 1.47 /pabsolute/computed',
      'fliswarm talk -n gfa2 expose 10',
      'tcc offset inst 0, 0 /pabsolute/computed',
    ]);
  });

  it('offsets y and then x for positive translations', () => {
    expect(getComaFreeCommands('M1', '30', '30')).toEqual([
      'tcc talk prim "offset 0.0, -0.66, 0.0, 0.0, 15"',
      'tcc talk prim "offset 0.0, 0.0, 1.14, 25.98, 0.0"',
    ]);
  });

  it('offsets x and then y for negative translations', () => {
    expect(getComaFreeCommands('M2', '30', '-30')).toEqual([
      'tcc talk sec "offset 0.0, 0.0, -4.97, -25.98, 0.0"',
      'tcc talk sec "offset 0.0, 2.87, 0.0, 0.0, -15"',
    ]);
  });

  it('skips the axes that do not move', () => {
    expect(getComaFreeCommands('M1', '0', '30')).toEqual([
      'tcc talk prim "offset 0.0, 0.0, 1.32, 30, 0.0"',
    ]);
    expect(getComaFreeCommands('M1', '0', '0')).toEqual([]);
    expect(getComaFreeCommands('M1', '0', '-')).toEqual([]);
  });

  it('only accepts numbers', () => {
    for (const text of ['0', '-1.5', '+2', '.5', '3.', ' 10 ']) {
      expect(isValidNumber(text)).toBe(true);
    }
    for (const text of ['', ' ', '-', '1,5', '1e3', '0x10', 'NaN', '1 2']) {
      expect(isValidNumber(text)).toBe(false);
    }
  });

  it('has no commands if a value is not valid', () => {
    expect(getSlewCommand('', '70', '7', '11')).toBeUndefined();
    expect(getSlewCommand('180', '70', '7', 'a')).toBeUndefined();
    expect(getExposeCommands(12.5, 'a', '10')).toEqual([]);
    expect(getExposeCommands(12.5, '30', '')).toEqual([]);
    expect(getExposeCommands(12.5, '30', '-1')).toEqual([]);
    expect(getComaFreeCommands('M1', '', '30')).toEqual([]);
  });
});

describe('sequences', () => {
  const commands = getExposeCommands(0, '0', '10');

  it('sends each command when the previous one is done', async () => {
    const sent: string[] = [];
    let running = 0;
    const failure = await runSequence(commands, async (command) => {
      expect(running).toBe(0);
      running += 1;
      await Promise.resolve();
      running -= 1;
      sent.push(command);
      return result(true);
    });
    expect(failure).toBeNull();
    expect(sent).toEqual(commands);
  });

  it('stops at the first failure', async () => {
    const send = vi.fn(async (command: string) =>
      result(!command.startsWith('fliswarm'))
    );
    const failure = await runSequence(commands, send);
    expect(send).toHaveBeenCalledTimes(3);
    expect(failure).toMatchObject({
      command: 'fliswarm talk -n gfa5 expose 10',
      notSent: commands.slice(3),
    });
    expect(failure && mayBeOffset(failure)).toBe(true);
  });

  it('stops if a command cannot be sent', async () => {
    const send = vi.fn(async (): Promise<CommandResult> => {
      throw new Error('boson is not connected');
    });
    const failure = await runSequence(commands, send);
    expect(send).toHaveBeenCalledTimes(1);
    expect(failure?.error).toBe('boson is not connected');
    expect(failure && mayBeOffset(failure)).toBe(false);
  });
});
