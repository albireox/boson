/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: keywords.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Functions to read the values of the keywords. The actors do not always send all the
// values, or of the expected type, so these return `undefined` in that case.

import type { Keyword } from './api';

export function getNumber(keyword: Keyword | undefined, index = 0) {
  const value = keyword?.values[index];
  return typeof value === 'number' ? value : undefined;
}

/** A value as text. Also accepts numbers, for example for a name that looks like one. */
export function getString(keyword: Keyword | undefined, index = 0) {
  const value = keyword?.values[index];
  return typeof value === 'string' || typeof value === 'number'
    ? value.toString()
    : undefined;
}

export function getBoolean(keyword: Keyword | undefined, index = 0) {
  const value = keyword?.values[index];
  return typeof value === 'boolean' ? value : undefined;
}

/** All the values as text. Empty if the keyword is not known. */
export function getStrings(keyword: Keyword | undefined) {
  return (keyword?.values ?? []).map((value) =>
    typeof value === 'string'
      ? value
      : value === null
        ? ''
        : JSON.stringify(value)
  );
}
