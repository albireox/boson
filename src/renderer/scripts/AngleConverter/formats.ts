/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: formats.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The formats of an angle. The value is always in degrees.

import { parseNumber, parseSexagesimal } from 'renderer/Slew/angles';
import { toSexagesimal } from 'renderer/tcc';

export type FormatName = 'degrees' | 'dms' | 'hours' | 'hms';

interface Format {
  label: string;
  placeholder: string;
  parse: (text: string) => number | undefined;
  format: (degrees: number) => string;
}

const MAX_DEGREES = 360;

/** Without the zeros at the end, or the sign of a zero. */
const toDecimal = (value: number, decimals: number) =>
  String(Number(value.toFixed(decimals)) || 0);

const toHours = (value: number | undefined) =>
  value === undefined ? undefined : value * 15;

// The decimals are enough for 0.01″ in all of them.
export const FORMATS: Record<FormatName, Format> = {
  degrees: {
    label: 'Decimal degrees',
    placeholder: '157.5',
    parse: parseNumber,
    format: (degrees) => toDecimal(degrees, 6),
  },
  dms: {
    label: 'Degrees, dd:mm:ss',
    placeholder: '157:30:00',
    // Hours written here would be read as degrees.
    parse: (text) => (/h/i.test(text) ? undefined : parseSexagesimal(text)),
    format: (degrees) => toSexagesimal(degrees, 2),
  },
  hours: {
    label: 'Decimal hours',
    placeholder: '10.5',
    parse: (text) => toHours(parseNumber(text)),
    format: (degrees) => toDecimal(degrees / 15, 7),
  },
  hms: {
    label: 'Hours, hh:mm:ss',
    placeholder: '10:30:00',
    parse: (text) =>
      /[d°]/i.test(text) ? undefined : toHours(parseSexagesimal(text)),
    format: (degrees) => toSexagesimal(degrees / 15, 3),
  },
};

export interface Conversion {
  texts: Record<FormatName, string>;
  error?: string;
}

/** Converts what the user wrote in one of the formats, which does not change, to the rest. */
export function convertAngle(source: FormatName, text: string): Conversion {
  const degrees = FORMATS[source].parse(text);
  const isValid = degrees !== undefined && Math.abs(degrees) <= MAX_DEGREES;
  const get = (name: FormatName) => {
    if (name === source) return text;
    return isValid ? FORMATS[name].format(degrees) : '';
  };
  const texts = {
    degrees: get('degrees'),
    dms: get('dms'),
    hours: get('hours'),
    hms: get('hms'),
  };
  if (isValid || text.trim() === '') return { texts };
  return {
    texts,
    error:
      degrees === undefined
        ? 'Not a valid angle'
        : 'Must be between -360° and 360°, or -24 h and 24 h',
  };
}
