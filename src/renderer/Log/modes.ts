/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-30
 *  @Filename: modes.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { LogMode } from './LogConfigContext';

/** The names of the modes, in the order of the menu. */
export const MODE_LABELS: Record<LogMode, string> = {
  all: 'All messages',
  commands: 'Commands',
  commandsAndReplies: 'Commands and replies',
  myCommandsAndReplies: 'My commands and replies',
};

export const MODES = Object.keys(MODE_LABELS) as LogMode[];

/** Reads a mode from the configuration, which previous versions do not save. */
export function toMode(value: string | undefined): LogMode {
  return MODES.find((mode) => mode === value) ?? 'all';
}
