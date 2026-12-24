/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: model.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getBoolean, getString } from 'renderer/keywords';

/** Adds the path of the snapshot in a keyword to the list, if it is new. */
export function addSnapshot(
  paths: readonly string[],
  keyword: Keyword
): readonly string[] {
  const path = getString(keyword);
  return !path || paths.includes(path) ? paths : [...paths, path];
}

/** The paths of the snapshots, oldest first. */
export function getSnapshots(keywords: readonly Keyword[]) {
  return [...keywords]
    .sort((a, b) => a.id - b.id)
    .reduce(addSnapshot, [] as readonly string[]);
}

export function getFileName(path: string) {
  return path.slice(path.lastIndexOf('/') + 1);
}

/** Whether a label in the snapshot is that of the positioner that is being searched. */
export function matchesPositioner(label: string, search: string) {
  if (search.length >= 4) return label.includes(search);
  if (search === '') return false;
  return label.includes(`P${search.padStart(4, '0')}`);
}

/** The positioner that has locked the FPS. */
export function getLockingPositioner(
  locked: Keyword | undefined,
  lockedBy: Keyword | undefined
) {
  return getBoolean(locked) ? getString(lockedBy) : undefined;
}

export type FpsState = 'locked' | 'moving' | 'folded' | 'configured';

export function getFpsState(
  status: Keyword | undefined,
  folded: Keyword | undefined,
  locked: Keyword | undefined
): FpsState | undefined {
  if (!status && !folded && !locked) return undefined;

  if (getBoolean(locked)) return 'locked';
  // The status is a bit mask, sent as `0x...`. The second bit means moving.
  if ((Number(getString(status)) & 2) > 0) return 'moving';
  return (getBoolean(folded) ?? true) ? 'folded' : 'configured';
}
