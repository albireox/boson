/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useMovements.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { fetchFile } from 'renderer/api';
import { useKeyword } from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import {
  addMovement,
  getPreviousPath,
  type Movements,
  parseTrajectory,
} from './trajectory';

/**
 * How many files to read to find the robots that are disabled. After moving all of them
 * there are usually a few corrections. Each file has several MB.
 */
const MAX_PREVIOUS = 5;

async function fetchTrajectory(path: string) {
  return parseTrajectory(new TextDecoder().decode(await fetchFile(path)));
}

/**
 * The robots that were disabled before the movement in a file, and are not in any of the
 * following ones, from the previous files.
 */
async function fetchDisabled(path: string, isCurrent: () => boolean) {
  const moved = new Set<number>();
  let previous = getPreviousPath(path);
  for (let count = 0; previous && count < MAX_PREVIOUS; count += 1) {
    const trajectory = await fetchTrajectory(previous);
    if (!trajectory || !isCurrent()) return undefined;
    if (trajectory.disabled) {
      return new Set([...trajectory.disabled].filter((id) => !moved.has(id)));
    }
    trajectory.moved.forEach((id) => moved.add(id));
    previous = getPreviousPath(previous);
  }
  return undefined;
}

/**
 * The positions after the last movement of the robots, and those that are disabled. It is
 * not reset when connecting to other server.
 */
export default function useMovements() {
  const keyword = useKeyword('jaeger.trajectory_dump_file');
  const [last, setLast] = React.useState<Movements | null>(null);
  const isDisabledKnown = React.useRef(false);

  React.useEffect(() => {
    const path = getString(keyword);
    if (!keyword || !path) return undefined;

    let isCurrent = true;
    const load = async () => {
      const trajectory = await fetchTrajectory(path);
      if (!isCurrent || !trajectory) return;
      const { date, isCopy = false } = keyword;
      const next = {
        ...trajectory,
        // The date of a copy is when boson connected.
        date: isCopy ? (trajectory.endDate ?? 0) : date,
        isCopy,
      };
      setLast((previous) => addMovement(previous, next));

      if (trajectory.disabled) isDisabledKnown.current = true;
      if (isDisabledKnown.current) return;
      const disabled = await fetchDisabled(path, () => isCurrent);
      if (!isCurrent || !disabled) return;
      isDisabledKnown.current = true;
      trajectory.moved.forEach((id) => disabled.delete(id));
      setLast((current) => current && { ...current, disabled });
    };
    // The positions can still be updated with the button.
    load().catch((error) => console.warn('No trajectory:', error));
    return () => {
      isCurrent = false;
    };
  }, [keyword]);

  return last;
}
