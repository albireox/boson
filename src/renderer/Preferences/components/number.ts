/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: number.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export interface NumberLimits {
  min?: number;
  max?: number;
  isInteger?: boolean;
}

/** The number written by the user, or `null` if it is not valid or is out of the limits. */
export function parseNumber(text: string, limits: NumberLimits = {}) {
  const { min = -Infinity, max = Infinity, isInteger = false } = limits;
  const isNumber = isInteger
    ? /^\s*\d+\s*$/.test(text)
    : /^\s*(\d+\.?\d*|\.\d+)\s*$/.test(text);
  if (!isNumber) return null;
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}
