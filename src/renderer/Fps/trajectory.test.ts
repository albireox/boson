/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: trajectory.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  addMovement,
  type DatedTrajectory,
  getPreviousPath,
  parseTrajectory,
} from './trajectory';

type Position = [number, number];

const FOLDED: Position = [10, 170];

/** The points of a robot, which are the angle and the time. */
function path([alpha, beta]: Position, [newAlpha, newBeta]: Position) {
  const getPoints = (start: number, end: number) => [
    [start, 0.1],
    [(start + end) / 2, 5],
    [end, 10],
  ];
  return { alpha: getPoints(alpha, newAlpha), beta: getPoints(beta, newBeta) };
}

const INITIAL = { 1: FOLDED, 2: FOLDED, 3: [5, 160] };
const FINAL = { 1: [50, 100], 2: [20, 110], 3: [5, 160] };

/** As in `dump_trajectory`, in jaeger. The robot 3 does not move. */
function file(values: Record<string, unknown> = {}) {
  return JSON.stringify({
    success: true,
    trajectory_start_time: 1797910212.5,
    end_time: 1797910252.5,
    extra: {},
    trajectory: { 1: path(FOLDED, [50, 100]), 2: path(FOLDED, [20, 110]) },
    initial_positions: INITIAL,
    final_positions: FINAL,
    ...values,
  });
}

function getDisabled(values: Record<string, unknown>) {
  const disabled = parseTrajectory(file(values))!.disabled;
  return disabled && [...disabled];
}

describe('trajectory', () => {
  it('reads the positions', () => {
    const trajectory = parseTrajectory(file())!;
    expect(trajectory.succeeded).toBe(true);
    expect(trajectory.endDate).toBe(1797910252500);
    expect([...trajectory.moved]).toEqual([1, 2]);
    expect(Object.fromEntries(trajectory.positions)).toEqual(FINAL);
  });

  it('ignores the positions that are not known', () => {
    const text = file({ final_positions: { 1: [10, 100], 2: [null, null] } });
    expect([...parseTrajectory(text)!.positions.keys()]).toEqual([1]);
    const withNan = file().replace('"2":[20,110]', '"2":[NaN, NaN]');
    expect([...parseTrajectory(withNan)!.positions.keys()]).toEqual([1, 3]);
  });

  it('only uses a failed movement if the positions were measured', () => {
    const failed = file({ success: false, final_positions: INITIAL });
    expect(parseTrajectory(failed)).toMatchObject({
      succeeded: false,
      positions: new Map(),
      // It started, so this is still valid.
      disabled: new Set([3]),
    });
    expect(parseTrajectory(file({ success: false }))!.positions.size).toBe(3);
  });

  it('finds the disabled robots if all the others fold or unfold', () => {
    expect(getDisabled({})).toEqual([3]);
    const fold = {
      1: path([50, 100], FOLDED),
      2: path([20, 110], [10.4, 169.8]),
    };
    expect(getDisabled({ trajectory: fold })).toEqual([3]);
  });

  it('does not use other movements to find the disabled robots', () => {
    // A correction with the FVC. The others were already in their positions.
    const correction = { 1: path([50, 100], [50.5, 100.2]) };
    expect(getDisabled({ trajectory: correction })).toBeUndefined();
    const folded = { 1: path([10.3, 170], FOLDED) };
    expect(getDisabled({ trajectory: folded })).toBeUndefined();

    const extra = { kaiju_trajectory: false };
    expect(getDisabled({ extra })).toBeUndefined();
    // jaeger may have rejected it because one of them is disabled.
    const rejected = file({ success: false, trajectory_start_time: null });
    expect(parseTrajectory(rejected)).toMatchObject({
      disabled: undefined,
      moved: new Set(),
    });
  });

  it('rejects other files', () => {
    expect(parseTrajectory('[]')).toBeNull();
    expect(parseTrajectory('{}')).toBeNull();
    expect(() => parseTrajectory('<html>')).toThrow();
  });

  it('keeps what is known from the previous movements', () => {
    const get = (values: Partial<DatedTrajectory>): DatedTrajectory => ({
      succeeded: true,
      moved: new Set([1, 2]),
      positions: new Map([[1, [50, 100]]]),
      date: 1,
      isCopy: false,
      ...values,
    });
    const first = addMovement(null, get({ disabled: new Set([3, 4]) }));
    expect(first).toEqual({
      positions: new Map([[1, [50, 100]]]),
      date: 1,
      ready: new Map([
        [1, 1],
        [2, 1],
      ]),
      disabled: new Set([3, 4]),
    });

    // Only moves two, and one of them has been enabled again.
    const second = addMovement(first, get({ moved: new Set([1, 4]), date: 2 }));
    expect(second.disabled).toEqual(new Set([3]));
    expect(second.ready).toEqual(
      new Map([
        [1, 2],
        [2, 1],
        [4, 2],
      ])
    );

    const newer = get({ disabled: new Set([1, 5]), moved: new Set([2]) });
    const third = addMovement(second, { ...newer, date: 3 });
    expect(third.disabled).toEqual(new Set([1, 5]));
    expect(third.ready).toEqual(
      new Map([
        [2, 3],
        [4, 2],
      ])
    );

    // Without the new positions.
    const failed = get({ positions: new Map(), succeeded: false, date: 4 });
    expect(addMovement(second, failed)).toEqual(second);

    const copy = addMovement(null, get({ isCopy: true }));
    expect(copy.ready.size).toBe(0);
  });

  it('gets the previous file', () => {
    const get = (name: string) => getPreviousPath(`/data/61399/${name}`);
    expect(get('trajectory-61399-0010.json')).toBe(
      '/data/61399/trajectory-61399-0009.json'
    );
    expect(get('trajectory-61399-0001.json')).toBeUndefined();
    expect(get('other.json')).toBeUndefined();
  });
});
