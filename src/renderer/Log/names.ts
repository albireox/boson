/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-30
 *  @Filename: names.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

/**
 * Reads the name that the user has written for a window or a tab. Returns `null`, to use
 * the one by default, if it is empty or the same.
 */
export function parseName(text: string, defaultName: string) {
  const name = text.trim();
  return name === '' || name === defaultName ? null : name;
}
