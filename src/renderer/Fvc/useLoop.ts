/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2027-01-01
 *  @Filename: useLoop.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { fetchFile, watchReplies } from 'renderer/api';
import { useKeywords, useNow } from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import {
  getLoopState,
  getPlotPath,
  KEYWORDS,
  type LoopCommand,
  type LoopState,
  readReplies,
} from './model';

/** The last image, and the state of its loop. */
export default function useLoop() {
  const keywords = useKeywords(KEYWORDS);
  const path = getString(keywords['jaeger.fvc_filename']) ?? null;

  // The keywords do not say when the command ends.
  const [command, setCommand] = React.useState<LoopCommand | null>(null);
  React.useEffect(
    () =>
      watchReplies({
        onReplies: (replies) =>
          setCommand((current) => readReplies(current, replies)),
        onClear: () => {},
      }),
    []
  );

  const [isRunning, setIsRunning] = React.useState(false);
  const now = useNow(isRunning ? 1000 : null);
  const known = getLoopState(keywords, command, now);
  if (isRunning !== (known === 'running')) setIsRunning(!isRunning);

  // The image is from before boson connected, so check if its last plot exists.
  const [found, setFound] = React.useState({ path: '', exists: false });
  const pathToCheck = known === 'unknown' ? path : null;
  React.useEffect(() => {
    if (pathToCheck === null) return undefined;
    let active = true;
    const handleResult = (exists: boolean) => {
      if (active) setFound({ path: pathToCheck, exists });
    };
    fetchFile(getPlotPath(pathToCheck, 'zhaoBurgeTransform')).then(
      () => handleResult(true),
      () => handleResult(false)
    );
    return () => {
      active = false;
    };
  }, [pathToCheck]);

  let state: LoopState = known;
  if (known === 'unknown' && found.path === path) {
    state = found.exists ? 'done' : 'missing';
  }
  return { keywords, path, state };
}
