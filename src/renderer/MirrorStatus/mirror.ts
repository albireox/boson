/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: mirror.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What the mirror status window shows, from the values of the keywords.

import type { Keyword } from 'renderer/api';
import type { Severity, StatusColor } from 'renderer/components';
import { getNumber, getString } from 'renderer/keywords';

export const MIRROR_KEYWORDS = [
  'tcc.PrimOrient',
  'tcc.PrimDesOrient',
  'tcc.SecOrient',
  'tcc.SecDesOrient',
  'tcc.PrimEncMount',
  'tcc.PrimDesEncMount',
  'tcc.PrimCmdMount',
  'tcc.SecEncMount',
  'tcc.SecDesEncMount',
  'tcc.SecCmdMount',
  'tcc.PrimState',
  'tcc.SecState',
  'tcc.PrimMountErr',
  'tcc.SecMountErr',
  'tcc.mirrorConnState',
  'tcc.PrimStatus',
  'tcc.SecStatus',
] as const;

export type MirrorKeyword = (typeof MIRROR_KEYWORDS)[number];

/**
 * The first `length` values of a keyword as text. `?` for those that are not known, or
 * all of them if the keyword does not have enough values. With `grouped` the thousands
 * are separated by commas, which do not depend on the language of the system.
 */
export function formatValues(
  keyword: Keyword | undefined,
  length: number,
  decimals: number,
  grouped = false
) {
  const complete = keyword !== undefined && keyword.values.length >= length;
  return Array.from({ length }, (_, index) => {
    const value = complete ? getNumber(keyword, index) : undefined;
    if (value === undefined || !Number.isFinite(value)) return '?';
    // Adding zero prevents -0.
    const rounded = decimals === 0 ? Math.round(value) + 0 : value;
    return grouped
      ? rounded.toLocaleString('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : rounded.toFixed(decimals);
  });
}

/** Asks the controllers of both mirrors, without moving anything. */
export const STATUS_COMMAND = 'tcc mirror status';

/**
 * The bits of the status word of each actuator, from the worst to the least important. See
 * `#STATUS` in `MirrorControllers/Program.gal`, in
 * https://github.com/ApachePointObservatory/Galil, which inverts some of those of the
 * controller so that they are set if there is a problem.
 */
const AMPLIFIER_FAULTS = 0x60000;
/** They are also set if the switch is disconnected. */
const FORWARD_LIMIT = 0x800;
const REVERSE_LIMIT = 0x400;
/** The motor should be on a full step when it is not moving. It is usually not serious. */
const NOT_ON_STEP = 0x10000;
const IN_MOTION = 0x8000;

export interface ActuatorStatus {
  /** Only the worst problem, and how many others there are, to use little space. */
  text: string;
  severity: Severity;
  /** All the problems. */
  problems: string[];
}

function parseStatusWord(word: number | undefined): ActuatorStatus {
  if (word === undefined || !Number.isInteger(word) || word < 0) {
    return { text: '?', severity: 'normal', problems: [] };
  }

  const isSet = (bits: number) => (word & bits) !== 0;
  const problems: [string, string, Severity][] = [];
  if (isSet(AMPLIFIER_FAULTS)) {
    problems.push(['Amp fault', 'Amplifier fault', 'error']);
  }
  if (isSet(FORWARD_LIMIT) && isSet(REVERSE_LIMIT)) {
    const text = 'Both limit switches pressed, or disconnected';
    problems.push(['Limits', text, 'error']);
  } else if (isSet(FORWARD_LIMIT)) {
    problems.push(['Fwd limit', 'Forward limit switch pressed', 'error']);
  } else if (isSet(REVERSE_LIMIT)) {
    problems.push(['Rev limit', 'Reverse limit switch pressed', 'error']);
  }
  if (isSet(NOT_ON_STEP) && !isSet(IN_MOTION)) {
    problems.push(['Not on step', 'Motor not on a full step', 'warning']);
  }

  if (problems.length === 0) {
    return { text: 'OK', severity: 'normal', problems: [] };
  }
  const [name, , severity] = problems[0];
  const others = problems.length > 1 ? `+${problems.length - 1}` : '';
  return {
    text: name + others,
    severity,
    problems: problems.map(([, text]) => text),
  };
}

/** The status of the first `length` actuators, from their status words. */
export function getActuatorStatus(
  keyword: Keyword | undefined,
  length: number
) {
  const complete = keyword !== undefined && keyword.values.length >= length;
  return Array.from({ length }, (_, index) =>
    parseStatusWord(complete ? getNumber(keyword, index) : undefined)
  );
}

export type Mirror = 'M1' | 'M2';

/**
 * The connection of the TCC to the controller of a mirror. Without it the rest of the
 * values of the mirror are old. If it is not known they may not be.
 */
export function getController(
  keyword: Keyword | undefined,
  mirror: Mirror,
  current: boolean
) {
  const state = getString(keyword, mirror === 'M1' ? 0 : 1) || undefined;
  const isDisconnected =
    current && state !== undefined && state !== 'Connected';
  let severity: Severity = 'normal';
  if (isDisconnected) severity = state === 'Connecting' ? 'warning' : 'error';
  return {
    text: state === 'NotAvailable' ? 'Not available' : (state ?? '?'),
    severity,
    isDisconnected,
  };
}

/** The states of the Galil of a mirror that are not normal, or that need other text. */
const STATES: Record<string, { text?: string; color?: StatusColor }> = {
  Moving: { color: 'warning' },
  Homing: { color: 'warning' },
  Failed: { color: 'error' },
  NotHomed: { text: 'Not homed', color: 'error' },
};

/**
 * The state of a mirror, from `state, iteration, max. iterations, remaining, total time`.
 * If it is not current it is not known whether the mirror is still moving.
 */
export function getMirrorState(keyword: Keyword | undefined, current: boolean) {
  const get = (index: number) => {
    const value = getNumber(keyword, index);
    return value !== undefined && Number.isFinite(value) && value >= 0
      ? value
      : undefined;
  };
  const state = getString(keyword) || undefined;
  const isMoving = state === 'Moving' || state === 'Homing';
  const iteration = get(1);
  const maxIteration = get(2);
  const remaining = get(3);
  const total = get(4);

  let percent = 0;
  if (total && remaining !== undefined) percent = (1 - remaining / total) * 100;
  else if (maxIteration) percent = ((iteration ?? 0) / maxIteration) * 100;

  let iterations = '?';
  if (maxIteration === 0) iterations = '-';
  else if (iteration !== undefined && maxIteration !== undefined) {
    iterations = `${iteration}/${maxIteration}`;
  }

  // Without a total time the TCC does not know how long it takes.
  let time = '-';
  if (state === undefined || (isMoving && !current)) time = '?';
  else if (isMoving) {
    time =
      total && remaining !== undefined ? `${Math.floor(remaining)} s` : '?';
  }

  return {
    text: (state && STATES[state]?.text) ?? state ?? 'Unknown',
    color: current && state ? STATES[state]?.color : undefined,
    active: isMoving && current,
    iteration,
    iterations,
    remaining: time,
    percent: Math.max(0, Math.min(100, percent)),
  };
}
