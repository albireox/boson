/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useStageSelection.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { useStageStatus, useStore } from 'renderer/hooks';
import type { MacroName } from './macros';
import {
  createEmptySelection,
  getNextSelection,
  syncSelection,
} from './stages';

/**
 * The stages selected for a macro. If the stages are synced, those of the running macro
 * replace the ones that the user selected. `beforeSync` are still the latter.
 */
export default function useStageSelection(
  macro: MacroName,
  isRunning: boolean,
  autoMode = false
) {
  const status = useStageStatus(macro);
  const [syncStages] = useStore<boolean>('hal.syncStages');

  const initial = () => {
    const stages = createEmptySelection(autoMode);
    return { stages, beforeSync: stages, autoMode };
  };
  const [selection, setSelection] = React.useState(initial);
  if (selection.autoMode !== autoMode) setSelection(initial());

  const [seen, setSeen] = React.useState<unknown[]>([]);
  const current = [status, syncStages, isRunning];
  if (current.some((value, index) => value !== seen[index])) {
    setSeen(current);
    if (isRunning && syncStages) {
      setSelection((last) => ({
        ...last,
        stages: syncSelection(macro, last.stages, status),
      }));
    }
  }

  const select = (values: string[]) => {
    const stages = getNextSelection(values, autoMode);
    setSelection({ stages, beforeSync: stages, autoMode });
  };

  return {
    stages: selection.stages,
    beforeSync: selection.beforeSync,
    select,
  };
}
