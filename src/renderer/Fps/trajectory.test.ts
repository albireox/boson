/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: trajectory.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { parseTrajectory } from './trajectory';

/** As in `dump_trajectory`, in jaeger. */
function file(values: Record<string, unknown> = {}) {
  const points = { alpha: [[0, 0.1]], beta: [[180, 0.1]] };
  return JSON.stringify({
    success: true,
    end_time: 1797910252.5,
    trajectory: { 1: points, 2: points },
    initial_positions: { 1: [0, 180], 2: [0, 180], 3: [5, 170] },
    final_positions: { 1: [10, 100], 2: [20, 110], 3: [5, 170] },
    ...values,
  });
}

describe('trajectory', () => {
  it('reads the positions', () => {
    const trajectory = parseTrajectory(file())!;
    expect(trajectory.succeeded).toBe(true);
    expect(trajectory.endDate).toBe(1797910252500);
    expect([...trajectory.moved]).toEqual([1, 2]);
    expect(Object.fromEntries(trajectory.positions)).toEqual({
      1: [10, 100],
      2: [20, 110],
      3: [5, 170],
    });
  });

  it('ignores the positions that are not known', () => {
    const text = file({ final_positions: { 1: [10, 100], 2: [null, null] } });
    expect([...parseTrajectory(text)!.positions.keys()]).toEqual([1]);
    const withNan = file().replace('[20,110]', '[NaN, NaN]');
    expect([...parseTrajectory(withNan)!.positions.keys()]).toEqual([1, 3]);
  });

  it('only uses a failed movement if the positions were measured', () => {
    const initial = { 1: [0, 180], 2: [0, 180], 3: [5, 170] };
    const failed = file({ success: false, final_positions: initial });
    expect(parseTrajectory(failed)).toBeNull();
    expect(parseTrajectory(file({ success: false }))).toMatchObject({
      succeeded: false,
    });
  });

  it('rejects other files', () => {
    expect(parseTrajectory('[]')).toBeNull();
    expect(parseTrajectory('{}')).toBeNull();
    expect(() => parseTrajectory('<html>')).toThrow();
  });
});
