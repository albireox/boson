/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: motion.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Where the robots should be during a trajectory. jaeger does not measure their positions
// until it ends.

import type { Keyword } from 'renderer/api';
import { isFpsMoving } from 'renderer/fpsStatus';
import { isRecord, parseFile } from './trajectory';

/** An angle, in degrees, and the time since the start, in seconds. */
type PathPoint = readonly [angle: number, time: number];

export interface Path {
  alpha: readonly PathPoint[];
  beta: readonly PathPoint[];
}

/** Those of the robots that move, by their ID. */
export type Paths = ReadonlyMap<number, Path>;

export interface Motion {
  /** UNIX times, in milliseconds. It has not ended if the second one is missing. */
  start: number;
  end?: number;
}

export interface Animation extends Motion {
  paths: Paths;
}

/** jaeger sends the file of the trajectory and its duration one after the other. */
const MAX_GAP = 5000;

function isPoint(point: unknown): point is PathPoint {
  return (
    Array.isArray(point) &&
    typeof point[0] === 'number' &&
    typeof point[1] === 'number'
  );
}

function getPoints(value: unknown) {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  return value.every(isPoint) ? value : undefined;
}

/** Reads the paths in the file of a trajectory. Returns `null` if it is not valid. */
export function parsePaths(text: string): Paths | null {
  const data = parseFile(text);
  if (!data) return null;
  const paths = new Map<number, Path>();
  for (const [id, arms] of Object.entries(data.trajectory)) {
    if (!isRecord(arms)) continue;
    const alpha = getPoints(arms.alpha);
    const beta = getPoints(arms.beta);
    if (alpha && beta) paths.set(Number(id), { alpha, beta });
  }
  return paths;
}

/** The angle at some time. Before the first point, and after the last, it is constant. */
function interpolate(points: readonly PathPoint[], time: number) {
  // The first point after that time.
  let low = 0;
  let high = points.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (points[middle][1] > time) high = middle;
    else low = middle + 1;
  }
  if (low === 0) return points[0][0];
  if (low === points.length) return points[low - 1][0];
  const [angle, start] = points[low - 1];
  const [nextAngle, end] = points[low];
  return angle + ((nextAngle - angle) * (time - start)) / (end - start);
}

/** Where a robot should be, or `undefined` if it does not move. */
export function getExpectedAngles(
  animation: Animation | null,
  id: number,
  now: number
) {
  const path = animation?.paths.get(id);
  if (!animation || !path) return undefined;
  const time = ((animation.end ?? now) - animation.start) / 1000;
  return {
    alpha: interpolate(path.alpha, time),
    beta: interpolate(path.beta, time),
  };
}

/**
 * When the trajectory in `jaeger.trajectory_file` started and ended. It is `undefined` if
 * the current movement, or the last one, is not that trajectory.
 */
export function getMotion(keywords: {
  /** `jaeger.fps_status`, only if it is current. */
  status?: Keyword;
  /** `jaeger.trajectory_file` and `jaeger.move_time`, sent just before starting. */
  file?: Keyword;
  move?: Keyword;
  /** `jaeger.trajectory_dump_file`, which is sent when it ends or fails. */
  dump?: Keyword;
}): Motion | undefined {
  const { status, file, move, dump } = keywords;
  // It is not known when a copy was sent.
  if (!status || !file || !move || file.isCopy || move.isCopy) return undefined;
  const start = move.date;
  // The file is of a previous trajectory, or the duration of this one has not arrived.
  if (file.date > start || start - file.date > MAX_GAP) return undefined;

  const ends: number[] = [];
  const isMoving = isFpsMoving(status);
  if (!isMoving && status.date >= start) ends.push(status.date);
  if (dump && !dump.isCopy && dump.date >= start) ends.push(dump.date);
  if (ends.length > 0) return { start, end: Math.min(...ends) };
  return isMoving ? { start } : undefined;
}
