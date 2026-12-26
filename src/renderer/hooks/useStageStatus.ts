/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useStageStatus.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { getStrings } from 'renderer/keywords';
import { useKeywordListener } from './useKeywords';

/** The status of each stage of a HAL macro, the last time that it reported them. */
export default function useStageStatus(macroName: string) {
  const [status, setStatus] = React.useState<ReadonlyMap<string, string>>(
    new Map()
  );

  // All the macros use the same keyword, <macro>,<stage>,<status>,<stage>,<status>...
  useKeywordListener(['hal.stage_status'], (keyword) => {
    const [macro, ...stages] = getStrings(keyword);
    if (macro !== macroName) return;

    const newStatus = new Map<string, string>();
    for (let index = 0; index + 1 < stages.length; index += 2) {
      newStatus.set(stages[index], stages[index + 1]);
    }
    setStatus(newStatus);
  });

  return status;
}
