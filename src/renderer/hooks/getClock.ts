/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-27
 *  @Filename: getClock.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { TAI_MINUS_UTC } from 'renderer/tcc/convert';

export interface Clock {
  /** The UTC time, as UNIX time in seconds. */
  now: number;
  /** What is wrong with the time, if it could not be checked. */
  warning: string | undefined;
}

/**
 * The time, from that of the computer, in milliseconds, and its offset in seconds. The
 * offset is `null` if it could not be measured, and `undefined` until it is.
 */
export default function getClock(
  computerTime: number,
  offset: number | null | undefined,
  observatory: string
): Clock {
  const seconds = computerTime / 1000;
  if (typeof offset === 'number')
    return { now: seconds + offset, warning: undefined };

  // The computers at APO may be in TAI. Those at LCO are in UTC.
  const isTai = observatory === 'APO';
  return {
    now: isTai ? seconds - TAI_MINUS_UTC : seconds,
    warning:
      offset === undefined
        ? 'Checking the clock'
        : `Clock not checked, assumed to be ${isTai ? 'TAI' : 'UTC'}`,
  };
}
