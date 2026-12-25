/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: format.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// How the coordinates are shown, which the user can choose in the preferences.

import { toDms, toHms } from './convert';

export interface AngleFormat {
  /** Only for right ascension. The other angles are always in degrees. */
  raUnits: 'hours' | 'degrees';
  style: 'sexagesimal' | 'decimal';
}

export interface Coordinate {
  value: string;
  unit: string;
  /** The value, with its unit unless it is the usual one of a sexagesimal value. */
  text: string;
}

const DMS_UNIT = `°'"`;

/** A decimal number, without the sign if it is rounded to zero. */
function toDecimal(value: number, decimals: number) {
  return value.toFixed(decimals).replace(/^-(?=[0.]+$)/, '');
}

/** An angle in degrees, with about the same precision in both styles. */
export function formatAngle(degrees: number, { style }: AngleFormat) {
  return style === 'decimal' ? toDecimal(degrees, 5) : toDms(degrees);
}

/** The unit of `formatAngle`. */
export function getAngleUnit({ style }: AngleFormat) {
  return style === 'decimal' ? '°' : DMS_UNIT;
}

/**
 * Formats a coordinate in degrees. `axis` is its name, such as `RA` or `Alt`. The hour
 * angle is always in hours, minutes, and seconds.
 */
export function formatCoordinate(
  degrees: number,
  axis: string,
  format: AngleFormat
): Coordinate {
  const isRa = axis === 'RA';
  if (axis === 'HA' || (isRa && format.raUnits === 'hours')) {
    if (isRa && format.style === 'decimal') {
      const value = toDecimal(degrees / 15, 6);
      return { value, unit: 'h', text: `${value} h` };
    }
    const value = toHms(degrees);
    return { value, unit: 'hms', text: value };
  }

  const value = formatAngle(degrees, format);
  const unit = getAngleUnit(format);
  if (format.style === 'decimal') return { value, unit, text: `${value}°` };
  // Without the unit it would be read as hours.
  return { value, unit, text: isRa ? `${value} ${unit}` : value };
}

/**
 * The same coordinate in another format, to check it: in decimal degrees or, if it is
 * already in them, sexagesimal.
 */
export function formatAlternative(
  degrees: number,
  axis: string,
  format: AngleFormat
) {
  const decimal = formatCoordinate(degrees, axis, {
    raUnits: 'degrees',
    style: 'decimal',
  });
  // The hour angle does not have a decimal format.
  if (axis === 'HA') return `${toDecimal(degrees, 5)}°`;
  return formatCoordinate(degrees, axis, format).text === decimal.text
    ? formatCoordinate(degrees, axis, {
        raUnits: 'hours',
        style: 'sexagesimal',
      }).text
    : decimal.text;
}
