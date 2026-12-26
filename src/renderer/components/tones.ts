/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: tones.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

/** The state of an element of a diagram, which decides its colour. */
export type Tone =
  | 'success'
  | 'info'
  | 'reading'
  | 'warning'
  | 'error'
  /** Without power, or not connected. */
  | 'off'
  | 'unknown';

/** Whether it needs attention. */
export function isProblem(tone: Tone): tone is 'warning' | 'error' {
  return tone === 'warning' || tone === 'error';
}

/** The tone of a value that has an upper limit. */
export function getLimitTone(
  value: number | undefined,
  limits: { warning: number; error: number }
): Tone {
  if (value === undefined) return 'unknown';
  if (value >= limits.error) return 'error';
  return value >= limits.warning ? 'warning' : 'success';
}
