/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: useSettings.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { useStore } from 'renderer/hooks';
import { getSettingsKey, readSettings, type Settings } from './settings';

/**
 * The current values of the settings of a script, from the label of its window. The
 * definitions must be a constant.
 */
export default function useSettings<Definitions extends Settings>(
  label: string,
  definitions: Definitions
) {
  const [saved] = useStore<unknown>(getSettingsKey(label));
  return React.useMemo(
    () => readSettings(definitions, saved),
    [definitions, saved]
  );
}
