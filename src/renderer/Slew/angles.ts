/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: angles.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Functions to read the numbers and angles that the user writes.

/** A decimal number, or `undefined` if the text is anything else. */
export function parseNumber(text: string) {
  const trimmed = text.trim();
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(trimmed) ? Number(trimmed) : undefined;
}

/** The fields, with an optional sign, of a value such as `-10:30:00.5`. */
function splitFields(text: string) {
  const match = /^([+-]?)(.*)$/s.exec(
    text
      .trim()
      // Also accepts 10h30m00s and 10°30'00".
      .replace(/[hmsd°'"′″]+/gi, ' ')
      .replace(/−/g, '-')
      .trim()
  );
  const fields = (match?.[2] ?? '').trim().split(/\s*:\s*|\s+/);
  // Only the last one can have decimals.
  const isValid = fields.every((field, index) =>
    (index === fields.length - 1 ? /^(\d+\.?\d*|\.\d+)$/ : /^\d+$/).test(field)
  );
  return isValid
    ? { sign: match?.[1] === '-' ? -1 : 1, fields: fields.map(Number) }
    : undefined;
}

/** Whether the text has more than one field, although it may not be complete. */
export function isSexagesimal(text: string) {
  return /\d\s*[:hms\s]/i.test(text.trim());
}

/**
 * A decimal number, or up to three fields for the units, minutes, and seconds. The result
 * is in the same units, hours or degrees.
 */
export function parseSexagesimal(text: string) {
  const parts = splitFields(text);
  if (!parts || parts.fields.length > 3) return undefined;
  const [units, minutes = 0, seconds = 0] = parts.fields;
  if (minutes >= 60 || seconds >= 60) return undefined;
  return parts.sign * (units + minutes / 60 + seconds / 3600);
}

/**
 * The size of an offset, in arcseconds. As in STUI the last field is always the seconds,
 * so `1:30` is one minute and a half, and `90` the same.
 */
export function parseArcseconds(text: string) {
  const parts = splitFields(text);
  if (!parts || parts.fields.length > 3) return undefined;
  const { sign, fields } = parts;
  if (fields.slice(1).some((field) => field >= 60)) return undefined;
  return sign * fields.reduce((total, field) => total * 60 + field, 0);
}

/**
 * Separates two coordinates that were copied together, such as `10:30:00 +41:16:09` or
 * `157.5, 41.27`. Returns `null` if there are not exactly two.
 */
export function splitPair(text: string): [string, string] | null {
  const trimmed = text.trim().replace(/−/g, '-');
  const pairs = [
    trimmed.split(/\s*[,;\t]\s*/),
    // The sign of the second one.
    trimmed.split(/\s+(?=[+-])/),
    trimmed.split(/\s+/),
  ];
  const fields = trimmed.split(/\s+/);
  if (fields.length === 6) {
    pairs.push([fields.slice(0, 3).join(' '), fields.slice(3).join(' ')]);
  }
  const pair = pairs.find(
    (items) =>
      items.length === 2 &&
      items.every((item) => parseSexagesimal(item) !== undefined)
  );
  return pair ? [pair[0], pair[1]] : null;
}
