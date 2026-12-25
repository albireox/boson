/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: hardware.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What the hardware related to the interlocks is doing, as in the interlocks window of STUI
// (HARDWARE_STATUS and SPECIAL_BICOLOR in interlocks.tcl).

import type { Tone } from 'renderer/components/tones';
import type { Interlocks, State } from 'renderer/plc';

export interface Status {
  text: string;
  tone: Tone;
}

const UNKNOWN: Status = { text: 'Unknown', tone: 'unknown' };

export interface StopButton {
  /** The bit, which is set if the button is out. */
  name: string;
  label: string;
  /** The text inside the button. */
  shortLabel: string;
  /** The bit of the switch that bypasses it, with the key also turned. */
  bypass: string;
  /** The position in the diagram. */
  x: number;
  y: number;
}

export const STOP_BUTTONS: readonly StopButton[] = (
  [
    ['n_lower_stop', 'Lower level, north', 'N', 's2_c1', 170, 24],
    ['s_lower_stop', 'Lower level, south', 'S', 's2_c2', 170, 276],
    ['e_lower_stop', 'Lower level, east', 'E', 's2_c3', 316, 150],
    ['w_lower_stop', 'Lower level, west', 'W', 's2_c4', 24, 150],
    ['n_rail_stop', 'Rail, north', 'N', 's1_c6', 170, 60],
    ['s_rail_stop', 'Rail, south', 'S', 's1_c7', 170, 240],
    ['w_rail_stop', 'Rail, west', 'W', 's2_c0', 80, 150],
    ['n_wind_stop', 'Windscreen, north', 'N', 's1_c4', 170, 98],
    ['s_wind_stop', 'Windscreen, south', 'S', 's2_c5', 170, 202],
    ['n_fork_stop', 'Fork, north', 'N', 's1_c5', 192, 134],
    ['nw_fork_stop', 'Fork, north-west', 'NW', 's2_c6', 148, 134],
    ['cr_stop', 'Control room', 'CR', 's1_c1', 24, 276],
    ['tcc_stop', 'TCC', 'TCC', 's1_c0', 316, 276],
  ] as const
).map(([name, label, shortLabel, bypass, x, y]) => ({
  name,
  label,
  shortLabel,
  bypass: `${bypass}_bypass_sw`,
  x,
  y,
}));

export function getStopButtonStatus(
  interlocks: Interlocks,
  { name, bypass }: Pick<StopButton, 'name' | 'bypass'>
): Status {
  const isOut = interlocks.getState(name);
  if (isOut === undefined) return UNKNOWN;
  const isBypassed = interlocks.evaluate(['and', bypass, 'e_stop_byp_sw']);
  if (isBypassed) {
    return { text: isOut ? 'Out, bypassed' : 'In, bypassed', tone: 'warning' };
  }
  return isOut
    ? { text: 'Out', tone: 'success' }
    : { text: 'In', tone: 'error' };
}

/** Something with a sensor at each end. It is between them if none is set. */
function getTwoSensorStatus(
  first: State,
  second: State,
  statuses: { first: Status; second: Status }
): Status {
  if (first === undefined || second === undefined) return UNKNOWN;
  if (first && second) return { text: 'Invalid', tone: 'error' };
  if (!first && !second) return { text: 'Moving', tone: 'warning' };
  return first ? statuses.first : statuses.second;
}

export type HardwareName =
  | 'altBrake'
  | 'azBrake'
  | 'clamp'
  | 'stop15'
  | 'building'
  | 'lift'
  | 'watchdog'
  | 'alarm';

export const HARDWARE_LABELS: Record<HardwareName, string> = {
  altBrake: 'Altitude brake',
  azBrake: 'Azimuth brake',
  clamp: 'Alignment clamp',
  stop15: '15° stop',
  building: 'Building',
  lift: 'Instrument lift',
  watchdog: 'MCP watchdog',
  alarm: 'Audio alarm',
};

/** The bit or result that has more information about each one. */
export const HARDWARE_BITS: Record<HardwareName, string> = {
  altBrake: 'alt_brake_dis_stat',
  azBrake: 'az_brake_dis_stat',
  clamp: 'clamp_dis_stat',
  stop15: 'deg_15_stop_ret',
  building: 'bldg_ok_alt',
  lift: 'lift_up_enable',
  watchdog: 'glenteks',
  alarm: 'audio_warning_1',
};

/** There are different switches for the logic of each axis. */
function getBuildingStatus(interlocks: Interlocks): Status {
  const clear = ['alt', 'az'].map((axis) =>
    interlocks.getState(`bldg_clear_${axis}`)
  );
  const on = ['alt', 'az'].map((axis) =>
    interlocks.getState(`bldg_on_${axis}`)
  );
  if (clear.includes(undefined)) return UNKNOWN;
  if (clear[0] !== clear[1]) {
    return {
      text: `Clear only in ${clear[0] ? 'altitude' : 'azimuth'}`,
      tone: 'error',
    };
  }
  if (clear[0]) {
    return on.includes(true)
      ? { text: 'Invalid', tone: 'error' }
      : { text: 'Clear', tone: 'success' };
  }
  return on.every(Boolean)
    ? { text: 'On the telescope', tone: 'warning' }
    : { text: 'Not clear', tone: 'warning' };
}

export function getHardware(
  interlocks: Interlocks
): Record<HardwareName, Status> {
  const get = (name: string) => interlocks.getState(name);
  const brake = {
    first: { text: 'On', tone: 'warning' },
    second: { text: 'Off', tone: 'success' },
  } as const;
  const lift = get('inst_lift_dn');
  const watchdog = get('mcp_watchdog_timer');
  const isBypassed = get('s2_c7_mcp_wtchdg_byp');
  const alarm = get('audio_warning_1');

  return {
    altBrake: getTwoSensorStatus(
      get('alt_brake_en_stat'),
      get('alt_brake_dis_stat'),
      brake
    ),
    azBrake: getTwoSensorStatus(
      get('az_brake_en_stat'),
      get('az_brake_dis_stat'),
      brake
    ),
    clamp: getTwoSensorStatus(
      get('clamp_en_stat'),
      get('clamp_dis_stat'),
      brake
    ),
    stop15: getTwoSensorStatus(get('deg_15_stop_ret'), get('deg_15_stop_ext'), {
      // It is only retracted to point below 15 degrees.
      first: { text: 'Retracted', tone: 'warning' },
      second: { text: 'Extended', tone: 'success' },
    }),
    building: getBuildingStatus(interlocks),
    lift:
      lift === undefined
        ? UNKNOWN
        : lift
          ? { text: 'Down', tone: 'success' }
          : { text: 'Up', tone: 'warning' },
    watchdog:
      watchdog === undefined
        ? UNKNOWN
        : watchdog
          ? { text: 'OK', tone: 'success' }
          : isBypassed
            ? { text: 'Fault, bypassed', tone: 'warning' }
            : { text: 'Fault', tone: 'error' },
    alarm:
      alarm === undefined
        ? UNKNOWN
        : alarm
          ? { text: 'On', tone: 'error' }
          : { text: 'Off', tone: 'success' },
  };
}

export interface Summary {
  name: string;
  title: string;
  /** The text for each state. */
  allowed: string;
  denied: string;
  /** Whether it is wrong that it is not allowed. */
  isRequired: boolean;
}

export const SUMMARIES: readonly Summary[] = [
  ...['Azimuth', 'Altitude', 'Rotator'].map((title) => ({
    name: title.toLowerCase(),
    title,
    allowed: 'Can move',
    denied: 'Blocked',
    isRequired: true,
  })),
  {
    name: 'instrument_changes',
    title: 'Instrument change',
    allowed: 'Allowed',
    denied: 'Not allowed',
    // It is only allowed while changing it.
    isRequired: false,
  },
];

export function getSummaryStatus(summary: Summary, state: State): Status {
  if (state === undefined) return UNKNOWN;
  if (state) {
    // Something unusual, but not wrong.
    const tone = summary.isRequired ? 'success' : 'info';
    return { text: summary.allowed, tone };
  }
  return { text: summary.denied, tone: summary.isRequired ? 'error' : 'off' };
}
