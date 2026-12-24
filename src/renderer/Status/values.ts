/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: values.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What the status window shows, from the values of the keywords.

import type { Keyword } from 'renderer/api';
import { getNumber, getString } from 'renderer/keywords';
import {
  airmass,
  APO_LATITUDE,
  hourAngle,
  rotate,
  toDms,
  toHms,
} from './convert';

export const NA = 'N/A';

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
  'tcc.SlewSuperseded',
] as const;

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
  return value === undefined || !Number.isFinite(value) ? NA : formatter(value);
}

function getSystem(keywords: Keywords) {
  const keyword = keywords['tcc.ObjSys'];
  // `None` without quotes is received as null.
  const name = keyword ? (getString(keyword) ?? 'None') : undefined;
  return {
    name: name ?? NA,
    labels: SYSTEMS[name ?? 'Unknown'] ?? SYSTEMS.Unknown,
  };
}

export function getNetPosition(keywords: Keywords) {
  const system = getSystem(keywords);
  const position = keywords['tcc.ObjNetPos'];
  const isRa = system.labels[0] === 'RA';

  return {
    name: getString(keywords['tcc.ObjName']) ?? NA,
    system: system.name,
    labels: system.labels,
    pos1: format(getNumber(position, 0), isRa ? toHms : toDms),
    pos1Unit: isRa ? 'hms' : `°'"`,
    pos2: format(getNumber(position, 3), toDms),
    rotator: getString(keywords['tcc.RotPos']) ?? NA,
    rotatorType: getString(keywords['tcc.RotType']) ?? '',
  };
}

export function getOffsets(keywords: Keywords) {
  const offset = keywords['tcc.ObjArcOff'];
  const x = getNumber(offset, 0);
  const y = getNumber(offset, 3);
  const angle = getNumber(keywords['tcc.ObjInstAng']);
  const boresight = keywords['tcc.Boresight'];

  let rotated = { x: NA, y: NA };
  if (x !== undefined && y !== undefined) {
    if (angle === undefined) {
      rotated = { x: '??:??:??', y: '??:??:??' };
    } else {
      const result = rotate(x, y, angle);
      rotated = { x: toDms(result.x), y: toDms(result.y) };
    }
  }

  return {
    labels: getSystem(keywords).labels,
    object: { x: format(x, toDms), y: format(y, toDms) },
    rotated,
    boresight: {
      x: format(getNumber(boresight, 0), toDms),
      y: format(getNumber(boresight, 1), toDms),
    },
  };
}

/** The offsets in azimuth, altitude, and rotator. */
export function getAxisOffsets(keyword: Keyword | undefined) {
  return [0, 3, 6].map((index) => format(getNumber(keyword, index), toDms));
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

/** The status word of an axis, which may be written in hexadecimal. */
export function parseStatusWord(value: unknown) {
  const word =
    typeof value === 'string' && /^0x[0-9a-f]+$/i.test(value)
      ? Number(value)
      : value;
  return typeof word === 'number' && Number.isInteger(word) && word >= 0
    ? word
    : undefined;
}

export function describeStatusWord(word: number) {
  const bits = word
    .toString(2)
    .split('')
    .reverse()
    .map((bit, index) => (bit === '1' ? BITS.get(index) : undefined))
    .filter((info) => info !== undefined);
  const severity = bits.some(([, level]) => level === 'error')
    ? ('error' as const)
    : bits.length > 0
      ? ('warning' as const)
      : undefined;

  return { text: bits.map(([text]) => text).join(', '), severity };
}

type Severity = 'error' | 'warning' | undefined;

export function getStateSeverity(state: string): Severity {
  if (state === 'Halted' || state === 'Halting') return 'error';
  if (state === 'Slewing' || state === 'Drifting') return 'warning';
  return undefined;
}

export function getAxes(keywords: Keywords) {
  return (['Az', 'Alt', 'Rot'] as const).map((name, index) => {
    const status = keywords[`tcc.${name}Stat`];
    const word = parseStatusWord(status?.values[3]);
    const state = getString(keywords['tcc.AxisCmdState'], index) ?? NA;
    const target = getNumber(keywords['tcc.TCCPos'], index);

    return {
      name,
      position: format(getNumber(keywords['tcc.AxePos'], index), (value) =>
        value.toFixed(1)
      ),
      target:
        target !== undefined && Number.isFinite(target)
          ? target.toFixed(1)
          : '',
      state,
      stateSeverity: getStateSeverity(state),
      errorCode: getString(keywords['tcc.AxisErrCode'], index) ?? NA,
      status:
        word === undefined
          ? { text: NA, severity: undefined }
          : describeStatusWord(word),
    };
  });
}

/** The hour angle. The telescope reports it at LCO, but not at APO. */
function getHourAngle(keywords: Keywords, observatory: string) {
  if (observatory === 'LCO') {
    return format(getNumber(keywords['lcotcc.tccHA']), toHms);
  }
  const az = getNumber(keywords['tcc.AxePos'], 0);
  const alt = getNumber(keywords['tcc.AxePos'], 1);
  if (az === undefined || alt === undefined) return NA;
  return format(hourAngle(az, alt, APO_LATITUDE), toHms);
}

export function getPointing(keywords: Keywords, observatory: string) {
  const alt = getNumber(keywords['tcc.AxePos'], 1);
  const scale = getNumber(keywords['tcc.ScaleFac']);

  return {
    hourAngle: getHourAngle(keywords, observatory),
    airmass: format(alt, (value) => airmass(value).toFixed(3)),
    zenithDistance: format(alt, (value) => (90 - value).toFixed(1)),
    focus: getString(keywords['tcc.SecFocus']) ?? NA,
    scale: format(scale, (value) => ((value - 1) * 1.0e6).toFixed(1)),
  };
}

export function getSlew(keywords: Keywords) {
  const states = keywords['tcc.AxisCmdState']?.values ?? [];
  const slewing = states.some((state) => String(state).includes('Slewing'));
  const superseded = Boolean(keywords['tcc.SlewSuperseded']?.values[0]);
  const duration = getNumber(keywords['tcc.SlewDuration']) ?? 0;

  return {
    // At LCO the duration is not known.
    visible: slewing && !superseded && duration > 0,
    duration: Number.isFinite(duration) ? duration : 0,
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
