/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: mirror.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What the mirror status window shows, from the values of the keywords.

import type { Keyword } from 'renderer/api';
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
 * The first `length` values of a keyword as text. Empty strings for those that are not
 * known, or all of them if the keyword does not have enough values.
 */
export function formatValues(
  keyword: Keyword | undefined,
  length: number,
  decimals: number
) {
  const complete = keyword !== undefined && keyword.values.length >= length;
  return Array.from({ length }, (_, index) => {
    const value = complete ? getNumber(keyword, index) : undefined;
    if (value === undefined || !Number.isFinite(value)) return '?';
    return decimals === 0
      ? Math.round(value).toString()
      : value.toFixed(decimals);
  });
}

/** The state of a mirror, `state, iteration, max. iterations, remaining, total time`. */
export function parseMirrorState(keyword: Keyword | undefined) {
  const get = (index: number) => {
    const value = getNumber(keyword, index) ?? 0;
    return Number.isFinite(value) && value >= 0 ? value : 0;
  };
  const state = getString(keyword) || 'Unknown';
  const iteration = get(1);
  const maxIteration = get(2);
  const remaining = get(3);
  const total = get(4);

  let progress = 0;
  if (total > 0) progress = (1 - remaining / total) * 100;
  else if (maxIteration > 0) progress = (iteration / maxIteration) * 100;

  return {
    state,
    active: state === 'Moving' || state === 'Homing',
    iteration,
    maxIteration,
    remaining: Math.floor(remaining),
    progress: Math.max(0, Math.min(100, progress)),
  };
}
