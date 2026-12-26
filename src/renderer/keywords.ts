/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: keywords.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Functions to read the values of the keywords. The actors do not always send all the
// values, or of the expected type, so these return `undefined` in that case.

import type { Keyword } from './api';

/** A keyword, or only its values if it comes from a reply. */
export type WithValues = Pick<Keyword, 'values'>;

export function getNumber(keyword: WithValues | undefined, index = 0) {
  const value = keyword?.values[index];
  return typeof value === 'number' ? value : undefined;
}

/** A value as text. Also accepts numbers, for example for a name that looks like one. */
export function getString(keyword: WithValues | undefined, index = 0) {
  const value = keyword?.values[index];
  return typeof value === 'string' || typeof value === 'number'
    ? value.toString()
    : undefined;
}

export function getBoolean(keyword: WithValues | undefined, index = 0) {
  const value = keyword?.values[index];
  return typeof value === 'boolean' ? value : undefined;
}

/** A boolean, which can also be sent as 0 or 1. */
export function getFlag(keyword: WithValues | undefined, index = 0) {
  const value = keyword?.values[index];
  const text = String(value).toLowerCase();
  if (['true', '1', 't'].includes(text)) return true;
  return ['false', '0', 'f'].includes(text) ? false : undefined;
}

/** A word in which each bit is a flag. It may be written in hexadecimal. */
export function parseStatusWord(value: unknown) {
  const word =
    typeof value === 'string' && /^0x[0-9a-f]+$/i.test(value)
      ? Number(value)
      : value;
  return typeof word === 'number' && Number.isInteger(word) && word >= 0
    ? word
    : undefined;
}

/** All the values as text. Empty if the keyword is not known. */
export function getStrings(keyword: WithValues | undefined) {
  return (keyword?.values ?? []).map((value) =>
    typeof value === 'string'
      ? value
      : value === null
        ? ''
        : JSON.stringify(value)
  );
}

/**
 * The name at an observatory of a keyword of the TCC, `tcc.<keyword>`. At LCO the actor
 * is `lcotcc`, and its keywords start with a lower case letter (see `getTCCKWDict` and
 * `getStatusDict` in lcoTCC). It does not have all of them.
 */
export function getTccKeyword(name: string, observatory: string) {
  if (observatory !== 'LCO' || !name.startsWith('tcc.')) return name;
  const keyword = name.slice('tcc.'.length);
  if (keyword === 'TCCPos') return 'lcotcc.tccPos';
  return `lcotcc.${keyword.charAt(0).toLowerCase()}${keyword.slice(1)}`;
}
