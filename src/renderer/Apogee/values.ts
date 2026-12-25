/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: values.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Reading of the values reported by the actors, and how severe they are.

import type { Severity } from 'renderer/components';

export type { Severity };

const TRUE = ['1', 'true', 'on', 'open', 'yes', 'available'];
const FALSE = ['0', 'false', 'off', 'closed', 'no', 'unavailable'];

export function toBoolean(value: unknown): boolean | null {
  if (value === true || value === 1) return true;
  if (value === false || value === 0) return false;
  if (typeof value !== 'string') return null;

  const text = value.trim().toLowerCase();
  if (TRUE.includes(text)) return true;
  return FALSE.includes(text) ? false : null;
}

export function toNumber(value: unknown): number | null {
  if (value == null || (typeof value === 'string' && value.trim() === '')) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function getWorstSeverity(...severities: Severity[]): Severity {
  if (severities.includes('error')) return 'error';
  return severities.includes('warning') ? 'warning' : 'normal';
}

/**
 * Parses pairs of forward and reverse limit switches. It is an error if both switches
 * of an actuator are on, and a warning if any is on or unknown.
 */
export function parseLimits(values: readonly (boolean | null)[]) {
  const limits = values.map((value) =>
    value === null ? '?' : value ? '1' : '0'
  );

  let severity: Severity = 'normal';
  if (!limits.every((limit) => limit === '0')) {
    const conflicting = values.some(
      (value, index) =>
        index % 2 === 0 && value === true && values[index + 1] === true
    );
    severity = conflicting ? 'error' : 'warning';
  }

  return { limits, severity };
}

export function toText(value: unknown, missing = '') {
  return typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
    ? value.toString()
    : missing;
}
