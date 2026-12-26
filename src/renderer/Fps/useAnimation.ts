/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: useAnimation.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { fetchFile } from 'renderer/api';
import { useDelayed } from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import type { Keywords } from './ieb';
import { type Animation, getMotion, type Paths, parsePaths } from './motion';

/** Time to receive the positions after a movement, in milliseconds. */
export const POSITIONS_DELAY = 5000;

/**
 * The current trajectory. After it ends it is kept until the new positions arrive, so that
 * the robots do not go back to the previous ones in the meantime. It is `null` if the paths
 * are not known, for example with a version of jaeger that does not send them.
 */
export default function useAnimation(
  keywords: Keywords,
  currentKeywords: Keywords,
  /** When the last positions were known. */
  positionsDate: number | undefined,
  /** Without animation the robots only flash while they move. */
  isEnabled: boolean
): Animation | null {
  const file = keywords['jaeger.trajectory_file'];
  const motion = getMotion({
    status: currentKeywords['jaeger.fps_status'],
    file,
    move: keywords['jaeger.move_time'],
    dump: keywords['jaeger.trajectory_dump_file'],
  });
  const start = motion?.start;
  const end = motion?.end;

  const [loaded, setLoaded] = React.useState<{
    id: number;
    paths: Paths;
  } | null>(null);

  const id = file?.id;
  const path = getString(file);
  const isRunning = isEnabled && motion !== undefined && end === undefined;
  React.useEffect(() => {
    if (!isRunning || id === undefined || !path) return undefined;
    let isCurrent = true;
    const load = async () => {
      const text = new TextDecoder().decode(await fetchFile(path));
      if (!isCurrent) return;
      const paths = parsePaths(text);
      if (paths) setLoaded({ id, paths });
    };
    // Without them the robots only flash.
    load().catch((error) => console.warn('No paths:', error));
    return () => {
      isCurrent = false;
    };
  }, [isRunning, id, path]);

  const paths = loaded && loaded.id === id ? loaded.paths : null;
  const isLate = useDelayed(end !== undefined, POSITIONS_DELAY);
  const isUpdated =
    start !== undefined && positionsDate !== undefined && positionsDate > start;

  return React.useMemo(
    () =>
      isEnabled && paths && start !== undefined && !isLate && !isUpdated
        ? { paths, start, end }
        : null,
    [isEnabled, paths, start, end, isLate, isUpdated]
  );
}
