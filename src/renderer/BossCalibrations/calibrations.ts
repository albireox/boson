/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: calibrations.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// From the `BOSS Calibrations` script of STUIAdditions.

import { getDarkCommand, getExposeCommand } from 'renderer/Boss/bossIcc';
import { getLampCommand, getPetalsCommand } from 'renderer/Mcp/commands';

/** As written by the user. The times are in seconds. */
export interface CalibrationOptions {
  biases: string;
  darkTime: string;
  hartmann: boolean;
  arc: boolean;
  /** Before the Hartmanns and the arc. */
  warmUp: string;
  flats: string;
  flatTime: string;
}

export const DEFAULT_CALIBRATIONS: CalibrationOptions = {
  biases: '1',
  darkTime: '20',
  hartmann: true,
  arc: true,
  // The time that HAL waits for the HgCd lamp. STUI did not wait.
  warmUp: '108',
  flats: '1',
  flatTime: '25',
};

const ARC_TIME = 4;

/** The largest values, which are those of STUI if it had them. */
const MAX_VALUES = {
  biases: 100,
  darkTime: 901,
  warmUp: 600,
  flats: 100,
  flatTime: 60,
};

export type NumericOption = keyof typeof MAX_VALUES;

const ARC_LAMPS_OFF = [
  getLampCommand('hgcd', false),
  getLampCommand('ne', false),
];

export const LAMPS_OFF = [...ARC_LAMPS_OFF, getLampCommand('ff', false)];

interface Calibrations {
  /** In order. Empty if there is nothing to do, or an option is not valid. */
  commands: string[];
  errors: Partial<Record<NumericOption, string>>;
}

/** The commands for the calibrations. Zero exposures or seconds skip that type. */
export function getCalibrations(
  options: CalibrationOptions,
  version: string | undefined
): Calibrations {
  const errors: Calibrations['errors'] = {};
  const read = (name: NumericOption) => {
    const text = options[name].trim();
    const isCount = name === 'biases' || name === 'flats';
    // The controllers use hundredths of a second.
    const pattern = isCount ? /^\d{1,3}$/ : /^\d{1,3}(\.\d{1,2})?$/;
    const value = pattern.test(text) ? Number(text) : NaN;
    if (value <= MAX_VALUES[name]) return value;
    errors[name] =
      `Must be ${isCount ? 'an integer ' : ''}from 0 to ${MAX_VALUES[name]}`;
    return 0;
  };

  const biases = read('biases');
  const darkTime = read('darkTime');
  const flatTime = read('flatTime');
  const flats = flatTime > 0 ? read('flats') : 0;
  const usesArcLamps = options.hartmann || options.arc;
  const warmUp = usesArcLamps ? read('warmUp') : 0;

  const isEmpty = biases + darkTime + flats === 0 && !usesArcLamps;
  if (isEmpty || Object.keys(errors).length > 0) {
    return { commands: [], errors };
  }

  const expose = (flavour: 'bias' | 'arc' | 'flat', time?: number) =>
    getExposeCommand({ flavour, time, count: 1 }, version);
  const commands = [
    getPetalsCommand(false),
    ...Array<string>(biases).fill(expose('bias')),
    ...(darkTime > 0 ? [getDarkCommand(darkTime, version)] : []),
  ];
  if (usesArcLamps) {
    commands.push(getLampCommand('hgcd', true), getLampCommand('ne', true));
    if (warmUp > 0) commands.push(`wait ${warmUp}`);
  }
  // At APO the actor does not turn on or off the lamps.
  if (options.hartmann) commands.push('hartmann collimate');
  if (options.arc) commands.push(expose('arc', ARC_TIME));
  // Even if they were not used, since they would also be in the flats.
  commands.push(...ARC_LAMPS_OFF);
  if (flats > 0) {
    commands.push(
      getLampCommand('ff', true),
      ...Array<string>(flats).fill(expose('flat', flatTime))
    );
  }
  commands.push(getLampCommand('ff', false));
  return { commands, errors };
}
