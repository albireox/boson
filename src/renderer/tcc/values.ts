/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: values.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The values of the keywords of the TCC, as shown in the status and slew windows.

import type { Keyword } from 'renderer/api';
import type { Severity, StatusColor } from 'renderer/components';
import { getNumber, getString, parseStatusWord } from 'renderer/keywords';
import {
  airmass,
  APO_LATITUDE,
  hourAngle,
  rotate,
  toShortHms,
} from './convert';
import {
  type AngleFormat,
  type Coordinate,
  formatAngle,
  formatCoordinate,
} from './format';

/** For the values that are not known. */
export const NOT_KNOWN = '?';
/** For those that do not exist. */
export const NO_VALUE = '-';
const UNKNOWN_STATE = 'Unknown';

/** Whether it is a real value, which can have units. */
export function hasValue(text: string) {
  return text !== NOT_KNOWN && text !== NO_VALUE;
}

type Keywords = Record<string, Keyword | undefined>;

export const STATUS_KEYWORDS = [
  'lcotcc.tccHA',
  'tcc.ObjName',
  'tcc.ObjSys',
  'tcc.ObjNetPos',
  'tcc.RotPos',
  'tcc.RotType',
  'tcc.ObjArcOff',
  'tcc.Boresight',
  'tcc.ObjInstAng',
  'tcc.CalibOff',
  'tcc.GuideOff',
  'tcc.AxePos',
  'tcc.TCCPos',
  'tcc.AxisCmdState',
  'tcc.AxisErrCode',
  'tcc.AzStat',
  'tcc.AltStat',
  'tcc.RotStat',
  'tcc.ScaleFac',
  'tcc.SecFocus',
  'tcc.SlewDuration',
  'tcc.SlewEnd',
  'tcc.Inst',
] as const;

export type StatusKeyword = (typeof STATUS_KEYWORDS)[number];

/** The letter before the date in the systems that have an equinox. */
const DATE_PREFIXES: Record<string, string> = { ICRS: 'J', FK5: 'J', FK4: 'B' };

/** Names of the coordinates of each coordinate system. */
const SYSTEMS: Record<string, [string, string]> = {
  ICRS: ['RA', 'Dec'],
  FK5: ['RA', 'Dec'],
  FK4: ['RA', 'Dec'],
  Gal: ['Long', 'Lat'],
  Topo: ['Az', 'Alt'],
  Obs: ['Az', 'Alt'],
  Phys: ['Az', 'Alt'],
  Mount: ['Az', 'Alt'],
  Unknown: ['RA', 'Dec'],
  NoCSys: ['', ''],
  Inst: ['Az', 'Alt'],
  GImage: ['Az', 'Alt'],
  None: ['', ''],
};

function format(
  value: number | undefined,
  formatter: (value: number) => string
) {
  return value === undefined || !Number.isFinite(value)
    ? NOT_KNOWN
    : formatter(value);
}

function getSystem(keywords: Keywords) {
  const keyword = keywords['tcc.ObjSys'];
  // `None` without quotes is received as null.
  const name = keyword ? (getString(keyword) ?? 'None') : undefined;
  const date = getNumber(keyword, 1);
  const prefix = DATE_PREFIXES[name ?? ''];
  const equinox = prefix && date ? ` ${prefix}${date.toFixed(1)}` : '';
  return {
    name: name === undefined ? NOT_KNOWN : `${name}${equinox}`,
    labels: SYSTEMS[name ?? 'Unknown'] ?? SYSTEMS.Unknown,
  };
}

/** Names of the coordinates of the current target. */
export const getCoordinateLabels = (keywords: Keywords) =>
  getSystem(keywords).labels;

export function getNetPosition(keywords: Keywords, angleFormat: AngleFormat) {
  const system = getSystem(keywords);
  const position = keywords['tcc.ObjNetPos'];
  const getCoordinate = (index: number, axis: string): Coordinate => {
    const value = getNumber(position, index);
    return value === undefined || !Number.isFinite(value)
      ? { value: NOT_KNOWN, unit: '', text: NOT_KNOWN }
      : formatCoordinate(value, axis, angleFormat);
  };

  return {
    name: getString(keywords['tcc.ObjName']) ?? NOT_KNOWN,
    system: system.name,
    labels: system.labels,
    pos1: getCoordinate(0, system.labels[0]),
    pos2: getCoordinate(3, system.labels[1]),
    rotator: format(getNumber(keywords['tcc.RotPos']), (value) =>
      value.toFixed(2)
    ),
    rotatorType: getString(keywords['tcc.RotType']) ?? '',
  };
}

export function getOffsets(keywords: Keywords, angleFormat: AngleFormat) {
  const toText = (value: number) => formatAngle(value, angleFormat);
  const offset = keywords['tcc.ObjArcOff'];
  const x = getNumber(offset, 0);
  const y = getNumber(offset, 3);
  const angle = getNumber(keywords['tcc.ObjInstAng']);
  const boresight = keywords['tcc.Boresight'];

  let rotated = { x: NOT_KNOWN, y: NOT_KNOWN };
  if (x !== undefined && y !== undefined && angle !== undefined) {
    const result = rotate(x, y, angle);
    rotated = { x: toText(result.x), y: toText(result.y) };
  }

  return {
    labels: getSystem(keywords).labels,
    object: { x: format(x, toText), y: format(y, toText) },
    rotated,
    boresight: {
      x: format(getNumber(boresight, 0), toText),
      // Each coordinate is its position, velocity, and time.
      y: format(getNumber(boresight, 3), toText),
    },
  };
}

/** The offsets in azimuth, altitude, and rotator. */
export function getAxisOffsets(
  keyword: Keyword | undefined,
  angleFormat: AngleFormat
) {
  return [0, 3, 6].map((index) =>
    format(getNumber(keyword, index), (value) =>
      formatAngle(value, angleFormat)
    )
  );
}

/** The meaning of the bits of the status of an axis, and if they are errors. */
const BITS = new Map<number, [string, 'error' | 'warning']>([
  [6, ['Reverse limit switch', 'error']],
  [7, ['Forward limit switch', 'error']],
  [13, ['Stop button', 'error']],
  [2, ['Reverse software limit', 'error']],
  [3, ['Forward software limit', 'error']],
  [11, ['Out of closed loop', 'error']],
  [12, ['Amplifier disabled', 'error']],
  [24, ['Fiducial error too large', 'error']],
  [18, ['Clock not set', 'error']],
  [16, ['1 Hz clock signal lost', 'error']],
  [0, ['Motor control buffer empty', 'warning']],
  [1, ['Position update late', 'warning']],
  [14, ['Semaphore owned by somebody else', 'warning']],
  [29, ['Windscreen touch down or cw', 'warning']],
  [30, ['Windscreen touch up or ccw', 'warning']],
  [4, ['Velocity limited', 'warning']],
  [5, ['Acceleration limited', 'warning']],
]);

interface AxisState {
  text: string;
  severity: Severity;
}

/** The names of the bits that are set, with the errors before the warnings, or `OK`. */
export function describeStatusWord(word: number): AxisState {
  const bits = word
    .toString(2)
    .split('')
    .reverse()
    .map((bit, index) => (bit === '1' ? BITS.get(index) : undefined))
    .filter((info) => info !== undefined);
  const errors = bits.filter(([, level]) => level === 'error');
  const warnings = bits.filter(([, level]) => level === 'warning');

  return {
    text: [...errors, ...warnings].map(([text]) => text).join(', ') || 'OK',
    severity:
      errors.length > 0 ? 'error' : warnings.length > 0 ? 'warning' : 'normal',
  };
}

/** The stop button, and what the MCP also reports while it is pressed. */
const STOP_BUTTON = 13;
const STOP_BUTTON_EFFECTS = [11, 12];

/** Whether a stop button is the only problem of an axis, from its status word. */
export function isOnlyStopButton(status: Keyword | undefined) {
  const word = parseStatusWord(status?.values[3]);
  if (word === undefined) return false;
  const errors = [...BITS]
    .filter(([bit, [, level]]) => level === 'error' && (word >>> bit) & 1)
    .map(([bit]) => bit);
  return (
    errors.includes(STOP_BUTTON) &&
    errors.every(
      (bit) => bit === STOP_BUTTON || STOP_BUTTON_EFFECTS.includes(bit)
    )
  );
}

function getAxisStatus(status: Keyword | undefined): AxisState {
  if (!status) return { text: UNKNOWN_STATE, severity: 'normal' };
  const word = parseStatusWord(status.values[3]);
  return word === undefined
    ? { text: 'Not responding', severity: 'error' }
    : describeStatusWord(word);
}

/** As in STUI, any state that is not known is an error. */
export function getStateColor(state: string): StatusColor | undefined {
  if (state === 'Tracking') return 'success';
  if (state === UNKNOWN_STATE || state === 'NotAvailable') return undefined;
  return state === 'Slewing' || state === 'Drifting' ? 'warning' : 'error';
}

/** The text of the error codes that are not shown as the TCC sends them. */
const ERROR_TEXTS = new Map([['HaltRequested', 'Halt requested']]);

/** The codes that are not a problem are those of `AxisNoWarnErrSet` in tcc. */
export function getErrorColor(code: string): StatusColor | undefined {
  if (code === 'OK') return 'success';
  return ['HaltRequested', 'NotAvailable'].includes(code) || !hasValue(code)
    ? undefined
    : 'error';
}

export function getAxes(keywords: Keywords) {
  return (['Az', 'Alt', 'Rot'] as const).map((name, index) => {
    const state =
      getString(keywords['tcc.AxisCmdState'], index) ?? UNKNOWN_STATE;
    // Some instruments do not have a rotator.
    const isAvailable = state !== 'NotAvailable';
    const position = getNumber(keywords['tcc.AxePos'], index);
    const target = getNumber(keywords['tcc.TCCPos'], index);

    const errorCode = isAvailable
      ? (getString(keywords['tcc.AxisErrCode'], index) ?? NOT_KNOWN)
      : NO_VALUE;

    return {
      name,
      position:
        position === undefined && !isAvailable
          ? NO_VALUE
          : format(position, (value) => value.toFixed(1)),
      // The TCC sends an empty value if the axis does not have a target.
      target:
        keywords['tcc.TCCPos'] && !Number.isFinite(target)
          ? NO_VALUE
          : format(target, (value) => value.toFixed(1)),
      state,
      stateColor: getStateColor(state),
      errorText: ERROR_TEXTS.get(errorCode) ?? errorCode,
      errorColor: getErrorColor(errorCode),
      status: isAvailable
        ? getAxisStatus(keywords[`tcc.${name}Stat`])
        : ({ text: NO_VALUE, severity: 'normal' } as const),
    };
  });
}

/** The hour angle. The telescope reports it at LCO, but not at APO. */
function getHourAngle(keywords: Keywords, observatory: string) {
  if (observatory === 'LCO') {
    return format(getNumber(keywords['lcotcc.tccHA']), toShortHms);
  }
  const az = getNumber(keywords['tcc.AxePos'], 0);
  const alt = getNumber(keywords['tcc.AxePos'], 1);
  if (az === undefined || alt === undefined) return NOT_KNOWN;
  return format(hourAngle(az, alt, APO_LATITUDE), toShortHms);
}

export function getPointing(keywords: Keywords, observatory: string) {
  const alt = getNumber(keywords['tcc.AxePos'], 1);
  const scale = getNumber(keywords['tcc.ScaleFac']);

  return {
    hourAngle: getHourAngle(keywords, observatory),
    airmass: format(alt, (value) => airmass(value).toFixed(3)),
    zenithDistance: format(alt, (value) => (90 - value).toFixed(1)),
    instrument: getString(keywords['tcc.Inst']) ?? NOT_KNOWN,
    focus: getString(keywords['tcc.SecFocus']) ?? NOT_KNOWN,
    scale: format(scale, (value) => ((value - 1) * 1.0e6).toFixed(1)),
  };
}

/**
 * The slew that is in progress. `tcc.SlewSuperseded` is not used because it can arrive
 * after the duration of the next slew.
 */
export function getSlew(keywords: Keywords) {
  const states = keywords['tcc.AxisCmdState']?.values ?? [];
  const keyword = keywords['tcc.SlewDuration'];
  const end = keywords['tcc.SlewEnd'];
  const duration = getNumber(keyword) ?? 0;

  return {
    // At LCO the duration is not known, and neither is when a copy was sent.
    visible:
      states.some((state) => String(state).includes('Slewing')) &&
      keyword !== undefined &&
      !keyword.isCopy &&
      duration > 0 &&
      !(end && end.date > keyword.date),
    start: keyword?.date ?? 0,
    duration,
  };
}

/** How far a slew has gone, with the times in seconds. */
export function getSlewProgress(elapsed: number, duration: number) {
  if (!(duration > 0)) return { percent: 0, remaining: 0 };
  const passed = Math.max(0, elapsed);
  return {
    percent: Math.min(100, (passed / duration) * 100),
    remaining: Math.floor(Math.max(0, duration - passed)),
  };
}
