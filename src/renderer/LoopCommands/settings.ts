/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: settings.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export interface LoopSettings {
  text: string;
  cycles: string;
  stopOnFailure: boolean;
}

const DEFAULTS: LoopSettings = { text: '', cycles: '1', stopOnFailure: true };

/** Reads what the user wrote the last time, maybe with another version. */
export function parseSettings(text: string | null): LoopSettings {
  let saved: Partial<Record<keyof LoopSettings, unknown>> | null = null;
  try {
    saved = JSON.parse(text ?? 'null');
  } catch {
    // Use the default values.
  }
  return {
    text: typeof saved?.text === 'string' ? saved.text : DEFAULTS.text,
    cycles: typeof saved?.cycles === 'string' ? saved.cycles : DEFAULTS.cycles,
    stopOnFailure: saved?.stopOnFailure !== false,
  };
}
