/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: parseParameter.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Parameter } from 'boson-script';

/**
 * The value that the user has typed, or `null` if it is not valid. The text of a boolean
 * is `true` or `false`.
 */
export default function parseParameter(
  text: string,
  parameter: Parameter
): number | string | boolean | null {
  // The script decides if a text is valid.
  if (parameter.type === 'text') return text;
  if (parameter.type === 'boolean') return text === 'true';

  const { min = -Infinity, max = Infinity, integer = false } = parameter;
  const value = Number(text);
  const isValid =
    text.trim() !== '' &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max &&
    (!integer || Number.isInteger(value));
  return isValid ? value : null;
}
