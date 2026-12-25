/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: parseParameter.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Parameter } from 'boson-script';

/** The number that the user has typed, or `null` if it is not valid. */
export default function parseParameter(text: string, parameter: Parameter) {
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
