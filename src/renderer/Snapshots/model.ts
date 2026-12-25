/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: model.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getBoolean, getString } from 'renderer/keywords';

/** Adds the path of the snapshot in a keyword to the list, if it is new. */
function addSnapshot(
  paths: readonly string[],
  keyword: Keyword
): readonly string[] {
  const path = getString(keyword);
  return !path || paths.includes(path) ? paths : [...paths, path];
}

/**
 * The paths of the snapshots, oldest first. The server may send a copy of the last value
 * of a keyword after boson has received newer values of the other one. It is older than
 * all of them, unless boson had already received that keyword, in which case it was sent
 * while boson was not connected.
 */
export function getSnapshots(keywords: readonly Keyword[]) {
  const isOldest = (copy: Keyword) =>
    copy.isCopy === true &&
    !keywords.some(
      ({ name, id, isCopy }) => name === copy.name && id < copy.id && !isCopy
    );
  const oldest = new Set(keywords.filter(isOldest));

  return [...keywords]
    .sort(
      (a, b) => Number(oldest.has(b)) - Number(oldest.has(a)) || a.id - b.id
    )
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
