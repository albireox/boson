/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: expose.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The options of an exposure. Each one follows the value reported by the instrument
// until the user chooses a different one.

import { toNumber, toText } from './values';

export type DitherChoice = 'A' | 'B' | 'Any';

export interface ExposeOptions {
  dither: DitherChoice;
  /** As typed by the user. */
  position: string;
  type: string;
  reads: string;
}

export interface ExposeState {
  defaults: ExposeOptions;
  /** Only the options that the user has changed. */
  user: Partial<ExposeOptions>;
  types: string[];
  /** The last `apogee.exposureState`. */
  exposure: readonly unknown[];
}

export type ExposeAction =
  | { name: 'user'; field: keyof ExposeOptions; value: string }
  | {
      name:
        | 'apogee.ditherPosition'
        | 'apogee.exposureState'
        | 'apogee.exposureTypeList';
      values: readonly unknown[];
    };

export const initialExposeState: ExposeState = {
  defaults: { dither: 'A', position: '', type: 'Object', reads: '60' },
  user: {},
  types: ['Object', 'Dark'],
  exposure: [],
};

function setDefaults(
  state: ExposeState,
  values: Partial<ExposeOptions>
): ExposeState {
  const user = { ...state.user };
  for (const field of Object.keys(values) as (keyof ExposeOptions)[]) {
    if (user[field] === values[field]) delete user[field];
  }
  return { ...state, user, defaults: { ...state.defaults, ...values } };
}

/** Uses the type and number of reads of the last exposure. */
function followExposure(state: ExposeState): ExposeState {
  const [exposureState, type, reads] = state.exposure;
  if (exposureState == null) return state;

  const values: Partial<ExposeOptions> = {};
  if (type != null) {
    const match = state.types.find(
      (item) => item.toLowerCase() === toText(type).toLowerCase()
    );
    if (match) values.type = match;
  }
  const number = toNumber(reads);
  if (number !== null) values.reads = String(Math.trunc(number));

  return setDefaults(state, values);
}

export function exposeReducer(
  state: ExposeState,
  action: ExposeAction
): ExposeState {
  switch (action.name) {
    case 'user': {
      const user = { ...state.user, [action.field]: action.value };
      if (action.value === state.defaults[action.field]) {
        delete user[action.field];
      }
      return { ...state, user };
    }
    case 'apogee.ditherPosition': {
      const [position, name] = action.values;
      const pixels = toNumber(position);
      return setDefaults(state, {
        dither: name === 'A' || name === 'B' ? name : 'Any',
        ...(pixels === null ? {} : { position: String(pixels) }),
      });
    }
    case 'apogee.exposureState':
      return followExposure({ ...state, exposure: action.values });
    case 'apogee.exposureTypeList': {
      const types =
        action.values[0] == null
          ? initialExposeState.types
          : action.values.map((value) => toText(value)).filter(Boolean);
      return followExposure({ ...state, types });
    }
  }
}

export function getOptions({ defaults, user }: ExposeState): ExposeOptions {
  return { ...defaults, ...user };
}

export function getDitherRange(limits: readonly unknown[] | undefined) {
  const minimum = toNumber(limits?.[0]);
  const maximum = toNumber(limits?.[1]);
  return minimum === null || maximum === null ? null : { minimum, maximum };
}

type Range = ReturnType<typeof getDitherRange>;

export function isValidPosition(position: string, range: Range) {
  const pixels = toNumber(position);
  if (pixels === null) return false;
  return !range || (pixels >= range.minimum && pixels <= range.maximum);
}

export function isValidReads(reads: string) {
  const number = toNumber(reads);
  return number !== null && Number.isInteger(number) && number >= 1;
}

/**
 * The command to move the dither before exposing, if it needs to be moved. Fails if the
 * position chosen by the user is not valid.
 */
export function getDitherCommand(state: ExposeState, range: Range) {
  const { dither, position } = getOptions(state);

  if (dither !== 'Any') {
    return dither === state.defaults.dither
      ? null
      : `apogee dither namedpos=${dither}`;
  }

  // The user has not asked to move it.
  if (state.user.dither === undefined && state.user.position === undefined) {
    return null;
  }
  if (!isValidPosition(position, range)) {
    throw new Error(
      range
        ? `Dither must be ${range.minimum} to ${range.maximum} pixels`
        : 'Dither position is not valid'
    );
  }
  const pixels = Number(position);
  if (pixels === toNumber(state.defaults.position)) return null;
  return `apogee dither pixelpos=${pixels.toFixed(2)}`;
}

export function getExposeCommand(state: ExposeState, comment: string) {
  const { type, reads } = getOptions(state);
  if (!isValidReads(reads)) throw new Error('Must specify number of reads');

  const command = `apogee expose nreads=${Number(reads)}; object=${type}`;
  const trimmed = comment.trim();
  return trimmed ? `${command}; comment=${JSON.stringify(trimmed)}` : command;
}

/** The commands of the sequence, in order, or what is wrong with the options. */
export function getSequenceCommands(
  state: ExposeState,
  range: Range,
  comment: string
): { commands?: string[]; problem?: string } {
  try {
    const dither = getDitherCommand(state, range);
    const expose = getExposeCommand(state, comment);
    return { commands: dither ? [dither, expose] : [expose] };
  } catch (error) {
    return { problem: error instanceof Error ? error.message : String(error) };
  }
}
