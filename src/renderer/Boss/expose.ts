/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: expose.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The options of an exposure, which are common to both observatories.

export const FLAVOURS = {
  object: 'Object',
  arc: 'Arc',
  flat: 'Flat',
  dark: 'Dark',
  bias: 'Bias',
} as const;

export type Flavour = keyof typeof FLAVOURS;

/** As written by the user. */
export interface ExposeOptions {
  flavour: Flavour;
  time: string;
  count: string;
}

export const DEFAULT_EXPOSE: ExposeOptions = {
  flavour: 'object',
  time: '',
  count: '1',
};

/** The options, once they are valid. */
export interface Exposure {
  flavour: Flavour;
  /** In seconds. Missing for a bias. */
  time?: number;
  count: number;
}

export interface ExposeResult {
  /** Missing if the options are not complete, or not valid. */
  exposure?: Exposure;
  errors: { time?: string; count?: string };
}

export function parseExposure(options: ExposeOptions): ExposeResult {
  const { flavour } = options;
  const errors: ExposeResult['errors'] = {};

  const count = options.count.trim();
  if (!/^\d{1,3}$/.test(count) || Number(count) === 0) {
    errors.count = 'The count must be an integer from 1 to 999';
  }

  const time = options.time.trim();
  // The controllers use hundredths of a second.
  const isTimeValid = /^\d{1,5}(\.\d{1,2})?$/.test(time) && Number(time) > 0;
  if (flavour !== 'bias' && time !== '' && !isTimeValid) {
    errors.time =
      'The exposure time must be a positive number of seconds, with up to two decimals';
  }

  if (errors.count) return { errors };
  if (flavour === 'bias') {
    return { errors, exposure: { flavour, count: Number(count) } };
  }
  return isTimeValid
    ? {
        errors,
        exposure: { flavour, time: Number(time), count: Number(count) },
      }
    : { errors };
}
