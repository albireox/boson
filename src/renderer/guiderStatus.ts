/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: guiderStatus.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from './api';
import { getString } from './keywords';

/** The bits of `cherno.guider_status`. See `GuiderStatus` in cherno. */
export const GuiderStatus = {
  IDLE: 1 << 0,
  EXPOSING: 1 << 1,
  PROCESSING: 1 << 2,
  CORRECTING: 1 << 3,
  STOPPING: 1 << 4,
  FAILED: 1 << 5,
  WAITING: 1 << 6,
} as const;

/**
 * The limits of the guide RMS, in arcsec. It is good below the first one, and bad above the
 * second one.
 */
/** From these values something needs attention, or is wrong. */
export interface Limits {
  warning: number;
  error: number;
}

export function getGuiderBits(status: Keyword | undefined) {
  // It can be a hexadecimal number, which is received as text.
  return Number(getString(status) ?? NaN);
}

/** Whether the guider has nothing to stop. Not if its status is not known. */
export function isIdle(status: Keyword | undefined) {
  return Boolean(getGuiderBits(status) & GuiderStatus.IDLE);
}

export function isGuiding(status: Keyword | undefined) {
  const bits = getGuiderBits(status);
  return !Number.isNaN(bits) && !(bits & GuiderStatus.IDLE);
}
