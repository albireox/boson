/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useTrajectory.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { fetchFile } from 'renderer/api';
import { useKeyword } from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import { parseTrajectory, type Trajectory } from './trajectory';

export interface DatedTrajectory extends Trajectory {
  /** UNIX time, in milliseconds. */
  date: number;
  /** Whether the robots moved before boson connected. */
  isCopy: boolean;
}

/**
 * The last movement of the robots after which their positions are known. It is not reset
 * when connecting to other server.
 */
export default function useTrajectory() {
  const keyword = useKeyword('jaeger.trajectory_dump_file');
  const [last, setLast] = React.useState<DatedTrajectory | null>(null);

  React.useEffect(() => {
    const path = getString(keyword);
    if (!keyword || !path) return undefined;

    let isCurrent = true;
    const load = async () => {
      const trajectory = parseTrajectory(
        new TextDecoder().decode(await fetchFile(path))
      );
      if (!isCurrent || !trajectory) return;
      const { date, isCopy = false } = keyword;
      setLast({
        ...trajectory,
        // The date of a copy is when boson connected.
        date: isCopy ? (trajectory.endDate ?? 0) : date,
        isCopy,
      });
    };
    // The positions can still be updated with the button.
    load().catch((error) => console.warn('No trajectory:', error));
    return () => {
      isCurrent = false;
    };
  }, [keyword]);

  return last;
}
