/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: target.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What the user writes to slew the telescope, and the command to do it. See
// `tccCmdParser.py` and `track.py` in tcc for APO, and `tccLCOCmdParser.py` and
// `target.py` in lcoTCC for LCO.

import type { Keyword } from 'renderer/api';
import { getNumber } from 'renderer/keywords';
import { cosd } from 'renderer/tcc';
import { isSexagesimal, parseNumber, parseSexagesimal } from './angles';
import type { Position } from './horizontal';
import { getSystem, type System } from './systems';

export const ROTATIONS = {
  object: 'Object',
  horizon: 'Horizon',
  mount: 'Mount',
  none: 'Do not move',
} as const;
export type Rotation = keyof typeof ROTATIONS;

export const WRAPS = {
  nearest: 'Nearest',
  negative: 'Negative',
  middle: 'Middle',
  positive: 'Positive',
} as const;
export type Wrap = keyof typeof WRAPS;

/** The offsets that can be kept, with the names used by the TCC. */
export const KEEP = {
  arcOffset: 'Object',
  boresight: 'Boresight',
  gCorrection: 'Guide',
  calibration: 'Calibration',
} as const;
export type KeepName = keyof typeof KEEP;

/** The contents of the form. The numbers are as the user wrote them. */
export interface Target {
  name: string;
  system: string;
  pos1: string;
  pos2: string;
  /** Whether the first coordinate is in hours, for the systems in which it can be. */
  isHours: boolean;
  date: string;
  rotation: Rotation;
  /** At LCO, the position angle. */
  angle: string;
  /** Only at LCO. */
  screen: boolean;
  keep: Record<KeepName, boolean>;
  azWrap: Wrap;
  rotWrap: Wrap;
  /** In mas per year. The first one includes the cosine of the declination. */
  pm1: string;
  pm2: string;
  /** In mas. */
  parallax: string;
  /** In km/s. */
  velocity: string;
  /** Slew first to a reference star near the target. */
  reference: boolean;
  minMag: string;
  maxMag: string;
}

export const DEFAULT_TARGET: Target = {
  name: '',
  system: 'icrs',
  pos1: '',
  pos2: '',
  isHours: false,
  date: '',
  rotation: 'object',
  angle: '0',
  screen: false,
  keep: {
    arcOffset: false,
    boresight: false,
    gCorrection: false,
    calibration: true,
  },
  // The default values of the TCC.
  azWrap: 'nearest',
  rotWrap: 'middle',
  pm1: '',
  pm2: '',
  parallax: '',
  velocity: '',
  reference: false,
  minMag: '',
  maxMag: '',
};

export function getDefaultTarget(observatory: string): Target {
  // At LCO the rotator only moves if there is an angle.
  return observatory === 'LCO'
    ? { ...DEFAULT_TARGET, angle: '' }
    : DEFAULT_TARGET;
}

export type NumericField =
  | 'pos1'
  | 'pos2'
  | 'date'
  | 'angle'
  | 'pm1'
  | 'pm2'
  | 'parallax'
  | 'velocity'
  | 'minMag'
  | 'maxMag';

/** The limits of the axes, from the TCC. They may not be known. */
export interface Limits {
  az?: Position;
  alt?: Position;
  rot?: Position;
}

export function getLimits(
  keywords: Record<
    'tcc.AzLim' | 'tcc.AltLim' | 'tcc.RotLim',
    Keyword | undefined
  >
): Limits {
  const getRange = (keyword: Keyword | undefined): Position | undefined => {
    const min = getNumber(keyword, 0);
    const max = getNumber(keyword, 1);
    return min === undefined || max === undefined ? undefined : [min, max];
  };
  return {
    az: getRange(keywords['tcc.AzLim']),
    alt: getRange(keywords['tcc.AltLim']),
    rot: getRange(keywords['tcc.RotLim']),
  };
}

export interface Slew {
  system: System;
  /** The fields that are wrong, and why. Those that are only missing are not included. */
  errors: Partial<Record<NumericField, string>>;
  /** In degrees. */
  position?: Position;
  equinox: number;
  /** Only if everything is correct. */
  command?: string;
}

/** The systems with proper motions, which are also those that accept a date. */
const isMean = (system: System) => system.date !== undefined;

/** The parts of the form that have an effect. The others are not in the command. */
export function getAvailable(target: Target, observatory: string) {
  const isApo = observatory !== 'LCO';
  const system = getSystem(target.system, observatory);
  const isMount = system.name === 'mount';
  return {
    name: isApo,
    rotation: isApo,
    angle: !isApo || target.rotation !== 'none',
    screen: !isApo,
    options: isApo,
    motion: isApo && isMean(system),
    reference: isApo && !isMount,
    azWrap: isApo && !isMount,
    rotWrap: isApo && target.rotation !== 'mount' && target.rotation !== 'none',
  };
}

/**
 * Changes the first coordinate. If the user starts to write a sexagesimal value it is
 * most likely in hours, and reading it as degrees would be a very different position.
 */
export function changeFirstCoordinate(
  target: Target,
  pos1: string,
  system: System
): Target {
  const startsSexagesimal =
    system.isHours && isSexagesimal(pos1) && !isSexagesimal(target.pos1);
  return { ...target, pos1, isHours: target.isHours || startsSexagesimal };
}

/** Changes the system, and what is not compatible with the new one. */
export function changeSystem(
  target: Target,
  name: string,
  observatory: string
): Target {
  const old = getSystem(target.system, observatory);
  const system = getSystem(name, observatory);
  const changed: Target = {
    ...target,
    system: system.name,
    // The same number would have a different meaning.
    date: '',
  };
  if (old.axes.join() !== system.axes.join()) {
    changed.pos1 = '';
    changed.pos2 = '';
  }
  // The other rotations need the position in the sky.
  if (system.name === 'mount' && !['mount', 'none'].includes(target.rotation)) {
    changed.rotation = 'none';
  } else if (old.name === 'mount' && system.name !== 'mount') {
    changed.rotation = 'object';
    changed.angle = '0';
  }
  return changed;
}

/** The options that are not the default ones, since they may not be visible. */
export function describeOptions(target: Target, observatory: string) {
  const available = getAvailable(target, observatory);
  if (!available.options) return [];

  const kept = (Object.keys(KEEP) as KeepName[])
    .filter((name) => name !== 'calibration' && target.keep[name])
    .map((name) => KEEP[name].toLowerCase());
  const hasMotion = [
    target.pm1,
    target.pm2,
    target.parallax,
    target.velocity,
  ].some((value) => value.trim() !== '');

  return [
    available.reference && target.reference && 'Reference star',
    kept.length > 0 && `Keep ${kept.join(', ')}`,
    !target.keep.calibration && 'Clear calibration',
    available.motion && hasMotion && 'Proper motion',
    available.azWrap &&
      target.azWrap !== DEFAULT_TARGET.azWrap &&
      `Az wrap ${target.azWrap}`,
    available.rotWrap &&
      target.rotWrap !== DEFAULT_TARGET.rotWrap &&
      `Rot wrap ${target.rotWrap}`,
  ].filter((text) => text !== false);
}

/** The parser of the TCC does not accept quotes in a text, and `!` starts a comment. */
const cleanName = (name: string) =>
  name
    .replace(/["!\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export function getSlew(
  target: Target,
  observatory: string,
  limits: Limits = {}
): Slew {
  const system = getSystem(target.system, observatory);
  const available = getAvailable(target, observatory);
  const errors: Slew['errors'] = {};

  /** Reads a field. If it is empty, or wrong, returns `undefined`. */
  const read = (
    field: NumericField,
    [min, max]: Position,
    parse = parseNumber,
    scale = 1
  ) => {
    const text = target[field];
    if (text.trim() === '') return undefined;
    const value = parse(text);
    if (value === undefined) {
      errors[field] = 'Not a valid number';
    } else if (value * scale < min || value * scale > max) {
      errors[field] = `Must be between ${min / scale} and ${max / scale}`;
    } else {
      return value * scale;
    }
    return undefined;
  };

  const isMount = system.name === 'mount';
  const scale = system.isHours && target.isHours ? 15 : 1;
  const range1: Position =
    system.name === 'ha'
      ? [-180, 180]
      : isMount
        ? (limits.az ?? [-360, 720])
        : [0, 360];
  const range2: Position =
    system.axes[1] === 'Alt'
      ? ((isMount ? limits.alt : undefined) ?? [0, 90])
      : [-90, 90];
  const pos1 = read('pos1', range1, parseSexagesimal, scale);
  const pos2 = read('pos2', range2, parseSexagesimal);
  const position: Position | undefined =
    pos1 === undefined || pos2 === undefined ? undefined : [pos1, pos2];

  const date = system.date ? read('date', [1800, 2200]) : undefined;
  const isRotatorMount = available.rotation && target.rotation === 'mount';
  const angle = available.angle
    ? read('angle', (isRotatorMount ? limits.rot : undefined) ?? [-360, 360])
    : undefined;

  const slew: Slew = {
    system,
    errors,
    position,
    equinox: date ?? system.date?.default ?? 2000,
    command: undefined,
  };
  const isComplete = () =>
    position !== undefined && Object.keys(errors).length === 0;

  if (observatory === 'LCO') {
    if (!position || !isComplete()) return slew;
    slew.command = [
      `lcotcc target ${position[0].toFixed(7)}, ${position[1].toFixed(7)}`,
      // Without it the rotator does not move.
      angle !== undefined && `/posAngle=${angle.toFixed(4)}`,
      system.name === 'ha' && '/ha',
      target.screen && '/screen',
    ]
      .filter(Boolean)
      .join(' ');
    return slew;
  }

  const qualifiers: string[] = [];
  const name = cleanName(target.name);
  if (name) qualifiers.push(`/name="${name}"`);

  if (target.rotation !== 'none') {
    if (target.angle.trim() === '') errors.angle = 'Needed for this rotation';
    qualifiers.push(`/rotAngle=${(angle ?? 0).toFixed(4)}`);
  }
  qualifiers.push(`/rotType=${target.rotation}`);

  const kept = (Object.keys(KEEP) as KeepName[]).flatMap((offset) => {
    if (offset === 'calibration') {
      return target.keep.calibration ? [] : ['noCalibration'];
    }
    return target.keep[offset] ? [offset] : [];
  });
  if (kept.length > 0) qualifiers.push(`/keep=(${kept.join(', ')})`);

  if (available.motion) {
    const range: Position = [-20_000, 20_000];
    const pm1 = read('pm1', range);
    const pm2 = read('pm2', range);
    const parallax = read('parallax', [0, 1000]);
    const velocity = read('velocity', [-10_000, 10_000]);
    if (position && (pm1 || pm2)) {
      // The TCC needs arcseconds per century, without the cosine of the declination.
      const cosine = cosd(position[1]);
      if (pm1 && cosine < 1e-6) {
        errors.pm1 = 'It is not defined at the pole';
      } else {
        const values = [
          (pm1 ?? 0) / Math.max(cosine, 1e-6) / 10,
          (pm2 ?? 0) / 10,
        ];
        qualifiers.push(
          `/pm=(${values.map((value) => value.toFixed(5)).join(', ')})`
        );
      }
    }
    if (parallax) qualifiers.push(`/px=${(parallax / 1000).toFixed(6)}`);
    if (velocity) qualifiers.push(`/rv=${velocity.toFixed(3)}`);
  }

  if (available.azWrap && target.azWrap !== DEFAULT_TARGET.azWrap) {
    qualifiers.push(`/azWrap=${target.azWrap}`);
  }
  if (available.rotWrap && target.rotWrap !== DEFAULT_TARGET.rotWrap) {
    qualifiers.push(`/rotWrap=${target.rotWrap}`);
  }

  if (available.reference && target.reference) {
    qualifiers.push('/ptError');
    const minMag = read('minMag', [-5, 30]);
    const maxMag = read('maxMag', [-5, 30]);
    if (minMag !== undefined && maxMag !== undefined) {
      qualifiers.push(`/magRange=(${minMag}, ${maxMag})`);
    } else {
      // Only one is not enough.
      const missing = 'Write both magnitudes, or none';
      if (minMag !== undefined) errors.maxMag ??= missing;
      if (maxMag !== undefined) errors.minMag ??= missing;
    }
  }

  if (!position || !isComplete()) return slew;
  const coordinates = position.map((value) => value.toFixed(7)).join(', ');
  const suffix = date === undefined ? '' : `=${date.toFixed(3)}`;
  slew.command = `tcc track ${coordinates} ${system.name}${suffix} ${qualifiers.join(' ')}`;
  return slew;
}

/** Goes back to the target after slewing to the reference star. */
export const RETURN_COMMAND = 'tcc track /ptError=objSlew';

/** Stops the axes. It is what HAL sends. There is not an equivalent at LCO. */
export const STOP_COMMAND = 'tcc axis stop';
