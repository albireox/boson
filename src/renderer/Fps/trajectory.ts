/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: trajectory.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The files that jaeger creates after each movement of the robots, with their positions.
// See `dump_trajectory` in `commands/trajectory.py`, in jaeger.

/** `lattice_position` in the configuration of jaeger, the same at both observatories. */
const FOLDED = [10, 170];
/** In degrees. The same as in `check_trajectory`, in jaeger. */
const FOLDED_TOLERANCE = 1;

export interface Trajectory {
  /** Whether all the robots reached their destinations. */
  succeeded: boolean;
  /**
   * The robots that moved. jaeger does not start a trajectory if any of them is disabled
   * or not initialised, so it is empty if it did not start.
   */
  moved: ReadonlySet<number>;
  /**
   * Alpha and beta, in degrees, of all the robots after the movement. It is empty if they
   * are not known.
   */
  positions: ReadonlyMap<number, readonly [number, number]>;
  /** The robots that are disabled or offline, if this trajectory allows to know it. */
  disabled?: ReadonlySet<number>;
  /** UNIX time, in milliseconds, when it finished, from the clock of jaeger. */
  endDate?: number;
}

export interface DatedTrajectory extends Trajectory {
  /** UNIX time, in milliseconds. */
  date: number;
  /** Whether the robots moved before boson connected. */
  isCopy: boolean;
}

/** What is known from all the movements. */
export interface Movements {
  /** The last positions that are known, and when. */
  positions: Trajectory['positions'];
  date: number;
  /**
   * When each robot moved without errors. After that it is not disabled, and does not have
   * a collision.
   */
  ready: ReadonlyMap<number, number>;
  disabled: ReadonlySet<number>;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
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

/** Whether most of the robots are folded at the first or last point of a trajectory. */
function areFolded(trajectories: readonly unknown[], end: 0 | -1) {
  const folded = trajectories.filter(
    (arms) =>
      isRecord(arms) &&
      [arms.alpha, arms.beta].every((points, index) => {
        // Each point is the angle and the time.
        const point: unknown = Array.isArray(points) && points.at(end);
        const angle: unknown = Array.isArray(point) && point[0];
        return (
          typeof angle === 'number' &&
          Math.abs(angle - FOLDED[index]) <= FOLDED_TOLERANCE
        );
      })
  );
  return folded.length > trajectories.length / 2;
}

/**
 * The robots that jaeger knows and are not in the trajectory. To fold or unfold the array
 * jaeger moves all of those that are enabled (see `get_robot_grid` and `check_trajectory`
 * in `kaiju.py`), so the others are disabled. This is not true for other trajectories,
 * such as the corrections after measuring with the FVC, which only have some of them.
 */
function getDisabled(data: Record<string, unknown>) {
  const { trajectory, initial_positions: initial, extra } = data;
  if (!isRecord(trajectory) || !isRecord(initial)) return undefined;
  // It was created by the user, instead of by kaiju.
  if (isRecord(extra) && extra.kaiju_trajectory === false) return undefined;
  const trajectories = Object.values(trajectory);
  if (areFolded(trajectories, 0) === areFolded(trajectories, -1)) {
    return undefined;
  }
  const ids = Object.keys(initial).filter((id) => !(id in trajectory));
  return new Set(ids.map(Number));
}

/**
 * Whether the final positions were measured. When it fails, for example due to a
 * collision, jaeger may not have asked the robots for them, and then they are the same as
 * the initial ones.
 */
function areMeasured(
  positions: Trajectory['positions'],
  initial: Trajectory['positions']
) {
  return [...positions].some(([id, [alpha, beta]]) => {
    const position = initial.get(id);
    return position && (position[0] !== alpha || position[1] !== beta);
  });
}

/** The contents of a file, or `null` if it is not a trajectory. */
export function parseFile(text: string) {
  // Python writes NaN, which is not valid in JSON.
  const data: unknown = JSON.parse(text.replaceAll(/\bNaN\b/g, 'null'));
  if (!isRecord(data) || !isRecord(data.trajectory)) return null;
  return { ...data, trajectory: data.trajectory } as Record<string, unknown> & {
    trajectory: Record<string, unknown>;
  };
}

/** Reads a file. Returns `null` if it is not valid. */
export function parseTrajectory(text: string): Trajectory | null {
  const data = parseFile(text);
  if (!data) return null;

  const succeeded = data.success === true;
  const hasStarted = typeof data.trajectory_start_time === 'number';
  const positions = getPositions(data.final_positions);
  const isKnown =
    succeeded || areMeasured(positions, getPositions(data.initial_positions));

  return {
    succeeded,
    moved: new Set(hasStarted ? Object.keys(data.trajectory).map(Number) : []),
    positions: isKnown ? positions : new Map(),
    disabled: hasStarted ? getDisabled(data) : undefined,
    endDate:
      typeof data.end_time === 'number' ? data.end_time * 1000 : undefined,
  };
}

/** What is known after a movement, with what was known before it. */
export function addMovement(
  previous: Movements | null,
  next: DatedTrajectory
): Movements {
  const { moved, positions, date } = next;
  const disabled = new Set(next.disabled ?? previous?.disabled);
  const ready = new Map(previous?.ready);
  // The last one may only have some robots, for example to correct their positions.
  next.disabled?.forEach((id) => ready.delete(id));
  for (const id of moved) {
    if (!next.disabled) disabled.delete(id);
    // Something may have changed if it was before boson connected.
    if (next.succeeded && !next.isCopy) ready.set(id, date);
  }
  const isKnown = positions.size > 0 || !previous;
  return {
    positions: isKnown ? positions : previous.positions,
    date: isKnown ? date : previous.date,
    ready,
    disabled,
  };
}

/** The file of the previous movement in the same night, if there is one. */
export function getPreviousPath(path: string) {
  const match = /^(.*-)(\d+)\.json$/.exec(path);
  if (!match || Number(match[2]) <= 1) return undefined;
  const sequence = String(Number(match[2]) - 1).padStart(match[2].length, '0');
  return `${match[1]}${sequence}.json`;
}
