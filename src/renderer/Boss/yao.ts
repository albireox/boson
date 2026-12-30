/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: yao.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What to show about the BOSS spectrograph at LCO, from the keywords of `yao`, and the
// commands of its mechanisms (`mech_commands.py`).

import type { Keyword } from 'renderer/api';
import type { Tone } from 'renderer/components/tones';
import { getFlag, getNumber, getString, getStrings } from 'renderer/keywords';
import type { Reading } from './environment';
import type { Exposure } from './expose';
import type { State } from './status';

type Keywords = Readonly<Record<string, Keyword | undefined>>;

/** The state of the cameras, and that of the specMech. */
export const STATUS_COMMANDS = ['yao status', 'yao mech status'] as const;

/**
 * After it restarts, the specMech rejects all the commands until this is sent. In yao it is
 * only known from the text of the errors.
 */
export const ACKNOWLEDGE_COMMAND = 'yao mech ack';

const UNKNOWN: State = { label: 'Unknown', severity: 'normal' };

/**
 * The states in `ControllerStatus`, in archon, by importance. There can be several at the
 * same time: for example, while exposing the readout is also pending.
 */
const CAMERA_STATES: [name: string, state: State][] = [
  ['ERROR', { label: 'Error', severity: 'error' }],
  ['READING', { label: 'Reading', severity: 'normal' }],
  ['FETCHING', { label: 'Fetching', severity: 'normal' }],
  ['EXPOSING', { label: 'Exposing', severity: 'normal' }],
  ['FLUSHING', { label: 'Flushing', severity: 'normal' }],
  ['READOUT_PENDING', { label: 'Readout pending', severity: 'warning' }],
  ['IDLE', { label: 'Idle', severity: 'normal' }],
];

const POWER_STATES: [name: string, state: State][] = [
  ['POWERBAD', { label: 'Bad', severity: 'error' }],
  ['POWEROFF', { label: 'Off', severity: 'warning' }],
  ['POWERON', { label: 'On', severity: 'normal' }],
];

function findState(
  states: typeof CAMERA_STATES,
  keyword: Keyword | undefined
): State {
  const names = getStrings(keyword).map((name) => name.trim().toUpperCase());
  return states.find(([name]) => names.includes(name))?.[1] ?? UNKNOWN;
}

/** From `yao.sp2_status_names`. */
export const getCameraState = (keyword: Keyword | undefined) =>
  findState(CAMERA_STATES, keyword);

export const getPowerState = (keyword: Keyword | undefined) =>
  findState(POWER_STATES, keyword);

/** See `expose` in `actor/commands/expose.py`, in archon. A bias does not have a time. */
export function getExposeCommand({ flavour, time, count }: Exposure) {
  const seconds = time === undefined ? '' : ` ${time}`;
  return `yao expose --${flavour}${seconds}${count > 1 ? ` --count ${count}` : ''}`;
}

/**
 * Stops the exposure, as HAL does. Without `--reset` the readout is pending, and yao does
 * not expose again.
 */
export const ABORT_COMMANDS = ['yao abort --reset'] as const;

/**
 * Why the cameras cannot expose, from the current `yao.sp2_status_names`. Do not send the
 * command in that case: before rejecting it, archon replaces the exposure that is running
 * (`ExposureDelegate.expose`), which cannot continue normally.
 */
export function getExposeProblem(keyword: Keyword | undefined) {
  const camera = getCameraState(keyword);
  const power = getPowerState(keyword);
  if (camera === UNKNOWN) {
    return 'The state of the cameras is not known. Update the status to expose';
  }
  if (camera.label !== 'Idle') {
    return `The cameras are not idle: ${camera.label.toLowerCase()}`;
  }
  return power.severity === 'normal' ? undefined : 'The CCDs do not have power';
}

/**
 * Whether the exposure can be stopped. During the readout `abort` fails, but it cancels the
 * readout and the image is lost.
 */
export function canAbort(keyword: Keyword | undefined) {
  return getCameraState(keyword).label === 'Exposing';
}

/** The keyword that was received last. */
function getLatest(...keywords: (Keyword | undefined)[]) {
  return keywords.reduce((latest, keyword) =>
    (keyword?.id ?? 0) > (latest?.id ?? 0) ? keyword : latest
  );
}

/** Whether there is an exposure that has not been read yet. */
export function isExposureActive(keyword: Keyword | undefined) {
  return ['Exposing', 'Readout pending', 'Reading', 'Fetching'].includes(
    getCameraState(keyword).label
  );
}

/**
 * The number of the last exposure that was read. yao only sends it with its status, so it can
 * also be the one that boson has seen, or that of the last exposure that started before
 * connecting, `next_exposure_no`, if the cameras are now idle.
 */
export function getLastNumber(
  status: Keyword | undefined,
  seen: Keyword | undefined,
  next: Keyword | undefined,
  names: Keyword | undefined
) {
  const isNextRead = next?.isCopy && getCameraState(names).label === 'Idle';
  // They always increase. After it starts, yao sends -1.
  const last = Math.max(
    ...[status, seen, isNextRead ? next : undefined].map(
      (keyword) => getNumber(keyword) ?? -1
    )
  );
  return last < 0 ? undefined : last;
}

export const MECHANISMS = ['shutter', 'left', 'right'] as const;

export type Mechanism = (typeof MECHANISMS)[number];

const MECHANISM_INFO: Record<
  Mechanism,
  { name: string; label: string; keyword: string }
> = {
  shutter: { name: 'Shutter', label: 'shutter', keyword: 'yao.shutter' },
  left: {
    name: 'Left Hartmann',
    label: 'left Hartmann door',
    keyword: 'yao.hartmann_left',
  },
  right: {
    name: 'Right Hartmann',
    label: 'right Hartmann door',
    keyword: 'yao.hartmann_right',
  },
};

export function getMechanismCommand(mechanism: Mechanism, open: boolean) {
  return `yao mech ${open ? 'open' : 'close'} ${mechanism}`;
}

export function getFanCommand(on: boolean) {
  return `yao mech fan ${on ? 'on' : 'off'}`;
}

interface Device {
  name: string;
  /** For the middle of a sentence. */
  label: string;
  text: string;
  tone: Tone;
}

/** A Hartmann door is in the beam when it is closed. The keywords must be current. */
export function getMechanism(
  mechanism: Mechanism,
  keywords: Keywords
): Device & { isOpen: boolean | undefined } {
  const { name, label, keyword } = MECHANISM_INFO[mechanism];
  const value = getString(keywords[keyword])?.toLowerCase();
  switch (value) {
    case 'open':
      return { name, label, text: 'Open', tone: 'success', isOpen: true };
    case 'closed':
      return { name, label, text: 'Closed', tone: 'off', isOpen: false };
    case 'transiting':
      return {
        name,
        label,
        text: 'Moving',
        tone: 'info',
        isOpen: undefined,
      };
    default:
      return {
        name,
        label,
        text: 'Unknown',
        tone: 'unknown',
        isOpen: undefined,
      };
  }
}

/** The fan of the specMech, which must be current. */
export function getFan(
  keyword: Keyword | undefined
): Device & { isOn: boolean | undefined } {
  const device = { name: 'Fan', label: 'fan' };
  const value = getString(keyword)?.toLowerCase();
  if (value === 'on') {
    return { ...device, text: 'On', tone: 'success', isOn: true };
  }
  return value === 'off'
    ? { ...device, text: 'Off', tone: 'off', isOn: false }
    : { ...device, text: 'Unknown', tone: 'unknown', isOn: undefined };
}

export function getAirPressure(keyword: Keyword | undefined): State {
  const value = getString(keyword)?.toLowerCase();
  if (value === 'on') return { label: 'On', severity: 'normal' };
  return value === 'off' ? { label: 'Off', severity: 'error' } : UNKNOWN;
}

/** The value that yao sends when the specMech does not reply. */
const NOT_AVAILABLE = -999;

function getValue(keyword: Keyword | undefined, index = 0) {
  const value = getNumber(keyword, index);
  return value === undefined ||
    !Number.isFinite(value) ||
    value === NOT_AVAILABLE
    ? undefined
    : value;
}

export function formatVolts(keyword: Keyword | undefined) {
  const volts = getValue(keyword);
  return volts === undefined ? '?' : `${volts.toFixed(1)} V`;
}

const MOTORS = ['a', 'b', 'c'] as const;

export const COLLIMATOR_KEYWORDS = [
  ...MOTORS.map((motor) => `yao.motor_${motor}`),
  'yao.motor_positions',
];

/** `yao.motor_a` is `position, velocity, current, limit`. */
function getMotorStatus(keyword: Keyword | undefined): State {
  const velocity = getValue(keyword, 1);
  if (velocity === undefined) return UNKNOWN;
  if (getFlag(keyword, 3)) return { label: 'Limit switch', severity: 'error' };
  return velocity !== 0
    ? { label: 'Moving', severity: 'warning' }
    : { label: 'OK', severity: 'normal' };
}

/** The motors of the collimator. After a move only `motor_positions` is updated. */
export function getMotors(keywords: Keywords) {
  return MOTORS.map((motor, index) => {
    const status = keywords[`yao.motor_${motor}`];
    const positions = keywords['yao.motor_positions'];
    const latest = getLatest(status, positions);
    const position = getValue(latest, latest === positions ? index : 0);
    return {
      name: motor.toUpperCase(),
      position,
      positionKeyword: latest,
      status: getMotorStatus(status),
      statusKeyword: status,
    };
  });
}

/** The alerts of yao (`alerts.py`), which are 1 if there is a problem. */
const ALERTS = {
  'yao.r2_ccd_temp_alert': 'red CCD temperature',
  'yao.b2_ccd_temp_alert': 'blue CCD temperature',
  'yao.r2_ln2_temp_alert': 'red LN2 temperature',
  'yao.b2_ln2_temp_alert': 'blue LN2 temperature',
} as const;

type Alert = keyof typeof ALERTS;

const ALERT_NAMES = Object.keys(ALERTS) as Alert[];

/**
 * What is out of range, from the current keywords. Missing if there are no problems but
 * the state of some of the alerts is not known.
 */
export function getProblems(keywords: Keywords): string[] | undefined {
  const problems = ALERT_NAMES.filter((name) => getFlag(keywords[name]));
  const isKnown = ALERT_NAMES.every(
    (name) => getFlag(keywords[name]) !== undefined
  );
  return problems.length > 0 || isKnown
    ? problems.map((name) => ALERTS[name])
    : undefined;
}

export const ENVIRONMENT_KEYWORDS = [
  ...ALERT_NAMES,
  // The sensors of each camera are in `header`, in `etc/yao.yml`.
  'yao.sp2_mod2_tempa',
  'yao.sp2_mod11_tempa',
  'yao.sp2_mod2_tempb',
  'yao.sp2_mod11_tempb',
  'yao.vacuum_red_log10_pa',
  'yao.vacuum_blue_log10_pa',
  'yao.temperature_red',
  'yao.temperature_blue',
  'yao.humidity_red',
  'yao.humidity_blue',
  'yao.temperature_collimator',
  'yao.humidity_collimator',
  'yao.specMech_temp',
];

export function getReadings(keywords: Keywords): Reading[] {
  const read = (name: string, decimals: number, alert?: Alert) => {
    const keyword = keywords[`yao.${name}`];
    const isProblem = alert !== undefined && getFlag(keywords[alert]) === true;
    return {
      text: getValue(keyword)?.toFixed(decimals) ?? '?',
      severity: isProblem ? 'error' : 'normal',
      keyword,
    } as const;
  };

  return [
    {
      label: 'CCD temperature',
      unit: '°C',
      values: [
        read('sp2_mod2_tempa', 1, 'yao.r2_ccd_temp_alert'),
        read('sp2_mod11_tempa', 1, 'yao.b2_ccd_temp_alert'),
      ],
    },
    {
      label: 'LN2 temperature',
      unit: '°C',
      values: [
        read('sp2_mod2_tempb', 1, 'yao.r2_ln2_temp_alert'),
        read('sp2_mod11_tempb', 1, 'yao.b2_ln2_temp_alert'),
      ],
    },
    {
      label: 'Vacuum',
      unit: 'log Pa',
      values: [read('vacuum_red_log10_pa', 2), read('vacuum_blue_log10_pa', 2)],
    },
    {
      label: 'Camera',
      unit: '°C',
      values: [read('temperature_red', 1), read('temperature_blue', 1)],
    },
    {
      label: 'Camera humidity',
      unit: '%',
      values: [read('humidity_red', 1), read('humidity_blue', 1)],
    },
    {
      label: 'Collimator',
      unit: '°C',
      values: [read('temperature_collimator', 1)],
    },
    {
      label: 'Collimator humidity',
      unit: '%',
      values: [read('humidity_collimator', 1)],
    },
    { label: 'specMech', unit: '°C', values: [read('specMech_temp', 1)] },
  ];
}
