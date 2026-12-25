/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: status.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What to show about each device, from the values of its keywords.

import {
  parseLimits,
  type Severity,
  toBoolean,
  toNumber,
  toText,
  getWorstSeverity,
} from './values';

type Values = readonly unknown[] | undefined;

export interface Summary {
  text: string;
  severity: Severity;
}

export const NUMBER_OF_LEDS = 4;
export const ALL_LEDS_ON = (1 << NUMBER_OF_LEDS) - 1;

export function getExposureText(state: Values) {
  if (state?.[0] == null) return 'Unknown';
  return `${toText(state[0])} ${toText(state[1])} ${toText(state[3])}`.trim();
}

const EXPOSING_STATES = [
  'exposing',
  'reading',
  'integrating',
  'processing',
  'utr',
];

/** Whether APOGEE reports that it is taking an exposure. */
export function isApogeeExposing(state: Values) {
  return EXPOSING_STATES.includes(toText(state?.[0]).toLowerCase());
}

export function getDitherPosition(position: Values, indexer: Values): Summary {
  if (toBoolean(indexer?.[0]) === false) {
    return { text: '', severity: 'normal' };
  }

  const pixels = toNumber(position?.[0]);
  if (pixels === null) return { text: '?', severity: 'warning' };

  const name = toText(position?.[1], '?');
  const text = `${pixels.toFixed(2)} pixels`;
  return {
    text: name === '?' ? text : `${name} = ${text}`,
    severity: 'normal',
  };
}

export function getDitherState(indexer: Values, limits: Values): Summary {
  if (toBoolean(indexer?.[0]) === false) {
    return { text: 'Off', severity: 'error' };
  }
  // Show nothing until the switches have been reported.
  if (!limits || limits.length < 2) return { text: '', severity: 'normal' };

  const parsed = parseLimits(limits.slice(0, 2).map(toBoolean));
  return {
    text:
      parsed.severity === 'normal' ? '' : `Limits ${parsed.limits.join(' ')}`,
    severity: parsed.severity,
  };
}

export function getCollimatorState(indexer: Values, limits: Values): Summary {
  if (toBoolean(indexer?.[0]) === false) {
    return { text: 'Off', severity: 'error' };
  }

  // Three pairs of switches.
  const parsed = parseLimits(
    Array.from({ length: 6 }, (_, index) => toBoolean(limits?.[index]))
  );
  return {
    text:
      parsed.severity === 'normal' ? 'OK' : `Limits ${parsed.limits.join(' ')}`,
    severity: parsed.severity,
  };
}

/** Whether the cold shutter is open, from its open and closed limit switches. */
export function isColdShutterOpen(limits: Values): boolean | null {
  const open = toBoolean(limits?.[0]);
  const closed = toBoolean(limits?.[1]);
  if (open === null || closed === null || open === closed) return null;
  return open;
}

function getColdShutterSummary(limits: Values): Summary {
  const open = toBoolean(limits?.[0]);
  const closed = toBoolean(limits?.[1]);

  if (open === false && closed === false) {
    return { text: 'Unknown', severity: 'warning' };
  }
  if (open === false && closed === true) {
    return { text: 'Closed', severity: 'normal' };
  }
  if (open === true && closed === false) {
    return { text: 'Open', severity: 'normal' };
  }
  if (open === true && closed === true) {
    return { text: 'Bad', severity: 'error' };
  }
  return { text: 'Unknown', severity: 'error' };
}

export function getLedMask(values: Values): number | null {
  const value = values?.[0];
  if (value == null || value === '') return null;
  const mask = Number(value);
  return Number.isInteger(mask) && mask >= 0 ? mask : null;
}

function getLedSummary(mask: number | null): Summary {
  if (mask === null) return { text: 'LEDs unknown', severity: 'warning' };
  if (mask === 0) return { text: 'LEDs all off', severity: 'normal' };
  if (mask === ALL_LEDS_ON) {
    return { text: 'LEDs ALL ON', severity: 'warning' };
  }

  const on = Array.from({ length: NUMBER_OF_LEDS }, (_, index) => index)
    .filter((index) => (mask & (1 << index)) !== 0)
    .map((index) => index + 1);
  return {
    text: `${on.length === 1 ? 'LED' : 'LEDs'} ${on.join(' ')} ON`,
    severity: 'warning',
  };
}

/** `limits` is ignored if there is no cold shutter, which is then always open. */
export function getShutterSummary(
  indexer: Values,
  limits: Values,
  leds: Values,
  hasColdShutter: boolean
): Summary {
  if (toBoolean(indexer?.[0]) === false) {
    return { text: 'Off', severity: 'error' };
  }

  const shutter: Summary = hasColdShutter
    ? getColdShutterSummary(limits)
    : { text: 'Open', severity: 'normal' };
  const led = getLedSummary(getLedMask(leds));
  return {
    text: `${shutter.text}; ${led.text}`,
    severity: getWorstSeverity(shutter.severity, led.severity),
  };
}

/** The names of the calibration sources, or `null` if the list is incomplete. */
export function getSourceNames(values: Values): string[] | null {
  if (!values || values.some((value) => value == null)) return null;
  return values.map((value) => toText(value));
}

/** The state of each source. Unknown if they do not match the names. */
export function getSourceStates(
  names: readonly string[],
  status: Values
): (boolean | null)[] {
  const states = (status ?? []).map(toBoolean);
  return states.length === names.length ? states : names.map(() => null);
}

function getSourcesSummary(names: readonly string[], status: Values): Summary {
  if (names.length !== (status?.length ?? 0)) {
    return { text: 'Sources unknown', severity: 'warning' };
  }

  const states = getSourceStates(names, status);
  const on = names.filter((_, index) => states[index] === true);
  const unknown = names.filter((_, index) => states[index] === null);
  const parts = [
    ...(on.length > 0 ? [`${on.join(', ')} ON`] : []),
    ...(unknown.length > 0 ? [`${unknown.join(', ')} unknown`] : []),
  ];

  return parts.length === 0
    ? { text: 'Sources off', severity: 'normal' }
    : { text: parts.join('; '), severity: 'warning' };
}

export function getCalBoxSummary(
  controller: Values,
  shutter: Values,
  names: readonly string[],
  status: Values
): Summary {
  const available = toBoolean(controller?.[0]);
  if (available === null) {
    return { text: 'Controller state unknown', severity: 'warning' };
  }
  if (!available) {
    return { text: 'Controller unavailable', severity: 'error' };
  }

  const open = toBoolean(shutter?.[0]);
  const sources = getSourcesSummary(names, status);
  return {
    text: `${open === null ? 'Unknown' : open ? 'Open' : 'Closed'}; ${sources.text}`,
    severity: getWorstSeverity(
      open === null ? 'warning' : 'normal',
      sources.severity
    ),
  };
}

export function isFpiShutterOpen(values: Values): boolean | null {
  const position = toText(values?.[0], '?').toLowerCase();
  if (position === 'open') return true;
  return position === 'closed' ? false : null;
}
