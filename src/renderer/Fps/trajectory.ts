/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: trajectory.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The files that jaeger creates after each movement of the robots, with their positions.
// See `dump_trajectory` in `commands/trajectory.py`, in jaeger.

export interface Trajectory {
  /** Whether all the robots reached their destinations. */
  succeeded: boolean;
  /**
   * The robots that moved. jaeger does not accept a trajectory if any of them is disabled
   * or not initialised.
   */
  moved: ReadonlySet<number>;
  /** Alpha and beta, in degrees, of all the robots after the movement. */
  positions: ReadonlyMap<number, readonly [number, number]>;
  /** UNIX time, in milliseconds, when it finished, from the clock of jaeger. */
  endDate?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getPositions(value: unknown) {
  const positions = new Map<number, readonly [number, number]>();
  if (!isRecord(value)) return positions;
  for (const [id, position] of Object.entries(value)) {
    if (!Array.isArray(position)) continue;
    const [alpha, beta] = position as unknown[];
    // They are null if jaeger does not know them.
    if (typeof alpha !== 'number' || typeof beta !== 'number') continue;
    positions.set(Number(id), [alpha, beta]);
  }
  return positions;
}

/**
 * Reads a file. Returns `null` if it does not have the positions after the movement: when
 * it fails, for example due to a collision, jaeger may not have asked the robots for them,
 * and then the final positions are the same as the initial ones.
 */
export function parseTrajectory(text: string): Trajectory | null {
  // Python writes NaN, which is not valid in JSON.
  const data: unknown = JSON.parse(text.replaceAll(/\bNaN\b/g, 'null'));
  if (!isRecord(data)) return null;

  const succeeded = data.success === true;
  const positions = getPositions(data.final_positions);
  if (positions.size === 0) return null;
  if (!succeeded) {
    const initial = getPositions(data.initial_positions);
    const isMeasured = [...positions].some(([id, [alpha, beta]]) => {
      const position = initial.get(id);
      return position && (position[0] !== alpha || position[1] !== beta);
    });
    if (!isMeasured) return null;
  }

  const ids = isRecord(data.trajectory) ? Object.keys(data.trajectory) : [];
  return {
    succeeded,
    moved: new Set(ids.map(Number)),
    positions,
    endDate:
      typeof data.end_time === 'number' ? data.end_time * 1000 : undefined,
  };
}
