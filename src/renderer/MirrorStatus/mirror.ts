/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: mirror.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What the mirror status window shows, from the values of the keywords.

import type { Keyword } from 'renderer/api';
import type { StatusColor } from 'renderer/components';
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
