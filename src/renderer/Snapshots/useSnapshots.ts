/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useSnapshots.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { getKeywordHistory } from 'renderer/api';
import { useKeywordListener } from 'renderer/hooks';
import { addSnapshot, getSnapshots } from './model';

const NAMES = ['jaeger.configuration_snapshot', 'jaeger.snapshot'];

/** The paths of the snapshots since boson started, oldest first. */
export default function useSnapshots() {
  const [previous, setPrevious] = React.useState<readonly string[]>([]);
  // Includes the last one before boson started, if the server keeps it.
  const [recent, addRecent] = React.useReducer(addSnapshot, []);

  useKeywordListener(NAMES, addRecent);

  React.useEffect(() => {
    let active = true;
    Promise.all(NAMES.map(getKeywordHistory))
      .then((history) => {
        if (active) setPrevious(getSnapshots(history.flat()));
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, []);

  return React.useMemo(
    () => [...new Set([...previous, ...recent])],
    [previous, recent]
  );
}
