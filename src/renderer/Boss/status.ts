/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: status.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What to show about the BOSS spectrograph, from the values of its keywords.

import type { Severity } from 'renderer/components';

export interface State {
  label: string;
  severity: Severity;
}

const UNKNOWN: State = { label: 'Unknown', severity: 'warning' };

const SHUTTER: Record<string, State> = {
  '1': { label: 'Open', severity: 'normal' },
  '2': { label: 'Closed', severity: 'normal' },
  '3': { label: 'Error', severity: 'error' },
};

export function getShutterState(value: unknown): State {
  if (value == null) return { label: 'Unknown', severity: 'normal' };
  return SHUTTER[String(Number(value))] ?? UNKNOWN;
}

/** The state of one of the Hartmann doors. */
function getDoorState(value: number): State {
  if (value === 1) return { label: 'Out', severity: 'normal' };
  if (value === 2) return { label: 'In', severity: 'normal' };
  return value === 3 ? { label: 'Error', severity: 'error' } : UNKNOWN;
}

const BOTH_DOORS: Record<string, string> = {
  '1,1': 'Out',
  '1,2': 'Left In',
  '2,1': 'Right In',
  '2,2': 'Both In',
};

/** `boss.screenStatus` has two bits for each door. */
export function getHartmannState(value: unknown): State {
  if (value == null) return { label: 'Unknown', severity: 'normal' };
  const number = Number(value);
  if (!Number.isFinite(number)) return UNKNOWN;

  const left = (number >> 2) & 0b11;
  const right = number & 0b11;
  const both = BOTH_DOORS[`${left},${right}`];
  if (both) return { label: both, severity: 'normal' };

  const states = [getDoorState(left), getDoorState(right)];
  const severity = states.some((state) => state.severity === 'error')
    ? 'error'
    : states.some((state) => state.severity === 'warning')
      ? 'warning'
      : 'normal';
  return { label: `${states[0].label} | ${states[1].label}`, severity };
}

/** Sorted by importance, since only the first bit that is set is shown. */
const MOTOR_BITS: [bit: number, label: string, severity: Severity][] = [
  [1, 'Limit switch', 'error'],
  [6, 'Find edge', 'warning'],
  [3, 'Moving', 'warning'],
  [7, 'Stopped', 'normal'],
  [2, 'Motor off', 'normal'],
];

export function getMotorStatus(value: unknown): State {
  if (value == null) return UNKNOWN;
  const number = Number(value);
  if (!Number.isFinite(number)) return UNKNOWN;

  const match = MOTOR_BITS.find(([bit]) => (number & (1 << bit)) !== 0);
  return match
    ? { label: match[1], severity: match[2] }
    : { label: 'OK', severity: 'normal' };
}

export function getMotorPosition(value: unknown) {
  if (value == null) return '?';
  const number = Number(value);
  return Number.isFinite(number) ? String(number) : '?';
}

/**
 * The progress of the exposure, from `boss.exposureState`, `<state>,<total>,<elapsed>`.
 * The time keeps running after the keyword was received unless it is paused.
 */
export function getExposureProgress(
  values: readonly unknown[] | undefined,
  secondsSinceReceived: number
) {
  const [state, total, elapsed] = values ?? [];
  const name = typeof state === 'string' ? state.toUpperCase() : null;
  const totalTime = typeof total === 'number' ? total : 0;
  const reported = typeof elapsed === 'number' ? elapsed : totalTime;

  const paused = name === 'PAUSED';
  const current = paused
    ? reported
    : Math.max(0, reported) + Math.max(0, secondsSinceReceived);
  const timed = name !== null && totalTime > 0;

  return {
    label: name ? name.charAt(0) + name.slice(1).toLowerCase() : 'Unknown',
    paused,
    timed,
    counting: timed && !paused && current < totalTime,
    percent: timed
      ? Math.max(0, Math.min(100, (current / totalTime) * 100))
      : 0,
    remaining: timed ? Math.max(0, totalTime - current) : 0,
  };
}
