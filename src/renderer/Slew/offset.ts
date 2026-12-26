/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: offset.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The offsets of the telescope. See `offset.py` in tcc for APO and in lcoTCC for LCO.

import type { Keyword } from 'renderer/api';
import { getNumber } from 'renderer/keywords';
import { rotate } from 'renderer/tcc';
import { parseArcseconds, parseNumber } from './angles';

export type OffsetType = 'arc' | 'arcXY' | 'boresight' | 'rotator';
export type OffsetMode = 'relative' | 'absolute';

export interface Offset {
  type: OffsetType;
  x: string;
  y: string;
  mode: OffsetMode;
}

export const DEFAULT_OFFSET: Offset = {
  type: 'arc',
  x: '',
  y: '',
  mode: 'relative',
};

interface OffsetInfo {
  type: OffsetType;
  label: string;
  description: string;
}

const OFFSETS: OffsetInfo[] = [
  {
    type: 'arc',
    label: 'Object',
    description: 'Along a great circle, in the coordinates of the object',
  },
  {
    type: 'arcXY',
    label: 'Object (X, Y)',
    description: 'Like the previous one, along the axes of the instrument',
  },
  {
    type: 'boresight',
    label: 'Boresight',
    description: 'Position of the object in the instrument',
  },
  {
    type: 'rotator',
    label: 'Rotator',
    description: 'Angle of the rotator',
  },
];

/** The TCC at LCO only has two of them, always relative. */
export function getOffsetTypes(observatory: string) {
  return observatory === 'LCO'
    ? OFFSETS.filter(({ type }) => type === 'arc' || type === 'rotator')
    : OFFSETS;
}

/** The largest offset, in arcseconds. The same as in STUI. */
const MAX_OFFSET = 3600;
const MAX_ROTATION = 360;

export function getAxes(type: OffsetType, labels: [string, string]) {
  if (type === 'rotator') return ['Rot'];
  // Without a target they do not have a name.
  return type === 'arc' && labels[0] !== '' ? labels : ['X', 'Y'];
}

export interface OffsetResult {
  errors: { x?: string; y?: string };
  /** In arcseconds, or degrees for the rotator. Those that are empty are zero. */
  values: number[];
  /** Why there is not a command, if it is not because of the values. */
  problem?: string;
  command?: string;
}

export function getOffset(
  offset: Offset,
  observatory: string,
  /** The angle between the object and the instrument, if it is known. */
  objectAngle: number | undefined
): OffsetResult {
  const { type, mode } = offset;
  const isRotator = type === 'rotator';
  const errors: OffsetResult['errors'] = {};
  const max = isRotator ? MAX_ROTATION : MAX_OFFSET;

  const read = (name: 'x' | 'y') => {
    if (offset[name].trim() === '') return 0;
    const value = (isRotator ? parseNumber : parseArcseconds)(offset[name]);
    if (value === undefined) errors[name] = 'Not a valid number';
    else if (Math.abs(value) > max) errors[name] = `The maximum is ${max}`;
    else return value;
    return 0;
  };
  const values = isRotator ? [read('x')] : [read('x'), read('y')];
  const result: OffsetResult = { errors, values, command: undefined };

  const isEmpty =
    offset.x.trim() === '' && (isRotator || offset.y.trim() === '');
  if (isEmpty || Object.keys(errors).length > 0) return result;

  if (observatory === 'LCO') {
    // The rotator is in arcseconds, although the others are in degrees.
    result.command = isRotator
      ? `lcotcc offset rotator ${(values[0] * 3600).toFixed(3)}`
      : `lcotcc offset arc ${toDegrees(values)}`;
    return result;
  }

  const suffix = `${mode === 'absolute' ? ' /pAbsolute' : ''} /computed`;
  if (isRotator) {
    result.command = `tcc offset rotator ${values[0].toFixed(6)}${suffix}`;
  } else if (type === 'arcXY') {
    if (objectAngle === undefined) {
      result.problem =
        'The angle between the object and the instrument is not known.';
      return result;
    }
    const { x, y } = rotate(values[0], values[1], -objectAngle);
    result.command = `tcc offset arc ${toDegrees([x, y])}${suffix}`;
  } else {
    result.command = `tcc offset ${type} ${toDegrees(values)}${suffix}`;
  }
  return result;
}

function toDegrees(arcseconds: number[]) {
  return arcseconds.map((value) => (value / 3600).toFixed(7)).join(', ');
}

export const OFFSET_KEYWORDS = [
  'tcc.ObjArcOff',
  'tcc.Boresight',
  'tcc.ObjInstAng',
  'tcc.RotPos',
] as const;

/**
 * The offsets that the telescope has now, in the same units as those of `getOffset`.
 * `undefined` if they are not known.
 */
export function getCurrentOffset(
  type: OffsetType,
  keywords: Record<(typeof OFFSET_KEYWORDS)[number], Keyword | undefined>
): number[] | undefined {
  if (type === 'rotator') {
    const angle = getNumber(keywords['tcc.RotPos']);
    return angle === undefined ? undefined : [angle];
  }
  const keyword =
    keywords[type === 'boresight' ? 'tcc.Boresight' : 'tcc.ObjArcOff'];
  // Each one is a position, a velocity, and a time.
  const x = getNumber(keyword, 0);
  const y = getNumber(keyword, 3);
  if (x === undefined || y === undefined) return undefined;
  if (type !== 'arcXY') return [x * 3600, y * 3600];

  const angle = getNumber(keywords['tcc.ObjInstAng']);
  if (angle === undefined) return undefined;
  const rotated = rotate(x * 3600, y * 3600, angle);
  return [rotated.x, rotated.y];
}
