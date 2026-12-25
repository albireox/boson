/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: positioners.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  areOutdated,
  getLastDate,
  getMovingPositioners,
  getPositioners,
  parsePositioner,
  type PositionerKeywords,
} from './positioners';
import type { DatedTrajectory } from './useTrajectory';

function keyword(
  values: unknown[],
  date = 1000,
  options: Partial<Keyword> = {}
): Keyword {
  return {
    id: date,
    date,
    name: 'x.y',
    values,
    commander: null,
    code: 'i',
    ...options,
  };
}

const READY = '0x6100101';

/** The positioners 1 and 2 have moved, and 3 has not. */
function move(date: number, options: Partial<DatedTrajectory> = {}) {
  return {
    succeeded: true,
    moved: new Set([1, 2]),
    positions: new Map([1, 2, 3].map((id) => [id, [50, 90 + id] as const])),
    date,
    isCopy: false,
    ...options,
  };
}

interface Status {
  alpha?: number;
  beta?: number;
  bits?: string;
  initialised?: boolean;
  disabled?: boolean;
  offline?: boolean;
  bootloader?: boolean;
  firmware?: string;
}

/** As in the `status` command of jaeger. */
function status(id: number, values: Status = {}, date = 1000) {
  const {
    alpha = 10,
    beta = 170,
    bits = READY,
    initialised = true,
    disabled = false,
    offline = false,
    bootloader = false,
    firmware = '04.01.21',
  } = values;
  return keyword(
    [
      id,
      alpha,
      beta,
      bits,
      initialised,
      disabled,
      offline,
      bootloader,
      firmware,
      3,
      2,
      '?',
    ],
    date
  );
}

function getState(values: Status) {
  return parsePositioner(status(1, values))?.state;
}

function getStates(keywords: Partial<PositionerKeywords>) {
  const positioners = getPositioners({
    statuses: [],
    disabled: [],
    ...keywords,
  });
  return Object.fromEntries(
    [...positioners.values()].map(({ id, state }) => [id, state])
  );
}

describe('positioners', () => {
  it('reads the status', () => {
    expect(parsePositioner(status(12))).toEqual({
      id: 12,
      state: 'ready',
      alpha: 10,
      beta: 170,
      flags: [],
      firmware: '04.01.21',
      can: '3, bus 2',
      date: 1000,
    });
    expect(parsePositioner(keyword([]))).toBeUndefined();
    // Only the ID, or values that are not valid.
    expect(parsePositioner(keyword([12]))?.state).toBe('unknown');
    expect(getState({ bits: 'abc' })).toBe('unknown');

    const unknown = parsePositioner(status(1, { alpha: -999, beta: -999 }));
    expect([unknown?.alpha, unknown?.beta]).toEqual([undefined, undefined]);
  });

  it('gets the state', () => {
    expect(getState({ bits: '0x6100901' })).toBe('collided');
    expect(getState({ bits: '0x6101101' })).toBe('collided');
    expect(getState({ bits: '0x6100001' })).toBe('moving');
    expect(getState({ initialised: false })).toBe('notReady');
    expect(getState({ bootloader: true, bits: '0x1800' })).toBe('notReady');
    expect(getState({ disabled: true, bits: '0x6100901' })).toBe('disabled');
    expect(getState({ disabled: true, offline: true })).toBe('offline');
  });

  it('reads the flags over 32 bits', () => {
    const { flags } = parsePositioner(status(1, { bits: '0x206120901' }))!;
    expect(flags).toEqual([
      'Alpha collision',
      'Alpha collision detection disabled',
      'Estimated position',
    ]);
  });

  it('uses the flags of the old firmware', () => {
    const firmware = '04.00.04';
    expect(getState({ firmware, bits: '0x21000001' })).toBe('ready');
    expect(getState({ firmware, bits: '0x29000001' })).toBe('collided');
    expect(getState({ firmware, bits: '0x20000001' })).toBe('moving');
  });

  it('finds those that are not connected', () => {
    const statuses = [status(1, {}, 10), status(2, {}, 20), status(3, {}, 21)];
    expect(getStates({ statuses, count: keyword([2], 15) })).toEqual({
      1: 'missing',
      2: 'ready',
      3: 'ready',
    });
    // The report is not complete.
    expect(getStates({ statuses, count: keyword([3], 15) })[1]).toBe('ready');
    // Without power.
    expect(getStates({ statuses, count: keyword([0], 30) })).toEqual({
      1: 'missing',
      2: 'missing',
      3: 'missing',
    });
  });

  it('uses the lists of disabled positioners if they are newer', () => {
    const statuses = [status(1, {}, 10), status(2, {}, 30)];
    const list = keyword([1, 2, 3], 20);
    expect(getStates({ statuses, disabled: [list, undefined] })).toEqual({
      1: 'disabled',
      2: 'ready',
      3: 'disabled',
    });
    // It is not known when a copy was sent.
    const copy = { ...list, isCopy: true };
    expect(getStates({ statuses, disabled: [copy] })[1]).toBe('ready');
  });

  it('marks the positioner that locks the FPS', () => {
    const statuses = [status(1), status(2, { bits: '0x6100901' })];
    const lockedBy = keyword([1, 7]);
    expect(getStates({ statuses, locked: keyword([true]), lockedBy })).toEqual({
      1: 'collided',
      2: 'collided',
      7: 'collided',
    });
    // After unlocking it there are no collisions.
    const locked = keyword([false], 2000);
    expect(getStates({ statuses, locked, lockedBy })).toEqual({
      1: 'ready',
      2: 'ready',
    });
    // It is part of the same report as the status.
    expect(getStates({ statuses, locked: keyword([false], 999) })[2]).toBe(
      'collided'
    );
  });

  it('uses the positions after a movement', () => {
    const statuses = [
      status(1, { bits: '0x6100901' }),
      status(2),
      status(3, { disabled: true }),
    ];
    const get = (trajectory: DatedTrajectory, rest = {}) =>
      getPositioners({ statuses, disabled: [], trajectory, ...rest });

    const positioners = get(move(2000));
    expect(positioners.get(1)).toMatchObject({
      state: 'ready',
      alpha: 50,
      beta: 91,
      flags: [],
      firmware: '04.01.21',
    });
    // It did not move, so its state is the same.
    expect(positioners.get(3)).toMatchObject({ state: 'disabled', beta: 93 });
    expect(getLastDate(positioners)).toBe(2000);
    expect(areOutdated(positioners, keyword([40], 1500))).toBe(false);
    expect(areOutdated(positioners, keyword([40], 2500))).toBe(true);

    // The status is newer.
    expect(get(move(900)).get(2)).toMatchObject({ alpha: 10, beta: 170 });
    // Disabled before and after the movement.
    const list = (date: number) => ({ disabled: [keyword([2, 3], date)] });
    expect(get(move(2000), list(1500)).get(2)?.state).toBe('ready');
    expect(get(move(2000), list(2500)).get(2)?.state).toBe('disabled');
    // It failed, so only the positions are known.
    const failed = get(move(2000, { succeeded: false }));
    expect(failed.get(1)).toMatchObject({ state: 'collided', alpha: 50 });
  });

  it('uses the positions after a movement without a status', () => {
    const get = (options: Partial<DatedTrajectory> = {}, rest = {}) =>
      getStates({ trajectory: move(2000, options), ...rest });

    expect(get()).toEqual({ 1: 'ready', 2: 'ready', 3: 'unknown' });
    expect(get({}, { disabled: [keyword([3], 1000)] })[3]).toBe('disabled');
    // The states may have changed before boson connected.
    expect(get({ isCopy: true })).toEqual({
      1: 'unknown',
      2: 'unknown',
      3: 'unknown',
    });
  });

  it('shows those that may be moving', () => {
    const statuses = [
      status(1),
      status(2, { disabled: true }),
      status(3, { initialised: false }),
    ];
    const positioners = getPositioners({ statuses, disabled: [] });
    const getMoving = (map: typeof positioners) =>
      [...getMovingPositioners(map, [7, 8]).values()].map(
        ({ id, state }) => `${id} ${state}`
      );
    expect(getMoving(positioners)).toEqual([
      '1 moving',
      '2 disabled',
      '3 notReady',
    ]);
    expect(getMoving(new Map())).toEqual(['7 moving', '8 moving']);
    // Only the list of those that are disabled is known.
    const disabled = [keyword([7])];
    expect(getMoving(getPositioners({ statuses: [], disabled }))).toEqual([
      '7 disabled',
      '8 moving',
    ]);
  });

  it('knows if they have moved', () => {
    const positioners = getPositioners({ statuses: [status(1)], disabled: [] });
    expect(areOutdated(positioners, undefined)).toBe(false);
    expect(areOutdated(positioners, keyword([40], 900))).toBe(false);
    expect(areOutdated(positioners, keyword([40], 1100))).toBe(true);
    const copy = keyword([40], 1100, { isCopy: true });
    expect(areOutdated(positioners, copy)).toBe(false);
    expect(areOutdated(new Map(), keyword([40]))).toBe(false);
  });
});
