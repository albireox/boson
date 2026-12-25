/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: format.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export function formatPositioner(id: number) {
  return `P${id.toString().padStart(4, '0')}`;
}

/** A number with some decimals, or `?` if it is not known. */
export function formatFixed(value: number | undefined, decimals: number) {
  return value === undefined ? '?' : value.toFixed(decimals);
}
