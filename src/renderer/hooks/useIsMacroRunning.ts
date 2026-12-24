/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useIsMacroRunning.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { useKeyword } from './useKeywords';

/** Whether HAL is running a macro. */
export default function useIsMacroRunning(macroName: string) {
  return useKeyword('hal.running_macros')?.values.includes(macroName) ?? false;
}
