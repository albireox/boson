/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: status.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The lamps at LCO, from the keywords of `lcolamps` (`LampState` in `controller.py`) and
// `lcotcc` (`ffLamp` in `tcsDevice.py`), and the commands to control them.

import type { Keyword } from 'renderer/api';
import type { Tone } from 'renderer/components/tones';
import { getFlag, getNumber, getString } from 'renderer/keywords';

export const LAMP_IDS = ['tcs', 'm2', 'hear', 'ne', 'laser'] as const;

export type LampId = (typeof LAMP_IDS)[number];

// The names are those in the configuration of the actor (`etc/lcolamps.yaml`), which also
// has `TCS_FF`, the same lamp as `lcotcc.ffLamp`.
const LAMPS: Record<
  LampId,
  { name: string; label: string; keyword: string; command: string }
> = {
  tcs: {
    name: 'Flat field (TCS)',
    label: 'TCS flat field lamp',
    keyword: 'lcotcc.ffLamp',
    command: 'lcotcc ff {state}',
  },
  m2: {
    name: 'Flat field (M2)',
    label: 'M2 flat field lamp',
    keyword: 'lcolamps.FF',
    command: 'lcolamps {state} FF',
  },
  hear: {
    name: 'HeAr',
    label: 'HeAr lamp',
    keyword: 'lcolamps.HeAr',
    command: 'lcolamps {state} HeAr',
  },
  ne: {
    name: 'Neon',
    label: 'neon lamp',
    keyword: 'lcolamps.Ne',
    command: 'lcolamps {state} Ne',
  },
  laser: {
    name: 'Laser',
    label: 'laser',
    keyword: 'lcolamps.Laser',
    command: 'lcolamps {state} Laser',
  },
};

export const SCREEN_KEYWORD = 'lcotcc.screenPos';

/** The azimuth, altitude, and rotator angle of the telescope. */
export const AXES_KEYWORD = 'lcotcc.axePos';

export const LAMP_KEYWORDS = LAMP_IDS.map((id) => LAMPS[id].keyword);

/** Updates all the lamps, including that of the TCS. */
export const STATUS_COMMAND = 'lcolamps status';

/** Also turns off the lamp of the TCS. */
export const ALL_OFF_COMMAND = 'lcolamps off';

export function getLampCommand(id: LampId, on: boolean) {
  return LAMPS[id].command.replace('{state}', on ? 'on' : 'off');
}

export interface Lamp {
  id: LampId;
  name: string;
  /** For the middle of a sentence. */
  label: string;
  text: string;
  tone: Tone;
  /** Also while it warms up. */
  isOn: boolean | undefined;
}

type State = Pick<Lamp, 'text' | 'tone' | 'isOn'>;

const UNKNOWN: State = { text: 'Unknown', tone: 'unknown', isOn: undefined };

const STATES: Record<string, State> = {
  ON: { text: 'On', tone: 'reading', isOn: true },
  WARMING: { text: 'Warming up', tone: 'info', isOn: true },
  OFF: { text: 'Off', tone: 'off', isOn: false },
};

function getState(id: LampId, keyword: Keyword | undefined) {
  if (id !== 'tcs') return STATES[getString(keyword)?.toUpperCase() ?? ''];
  const isOn = getFlag(keyword);
  return isOn === undefined ? undefined : STATES[isOn ? 'ON' : 'OFF'];
}

/** The keywords must be only those that are current. */
export function getLamp(
  id: LampId,
  keywords: Readonly<Record<string, Keyword | undefined>>
): Lamp {
  const { name, label, keyword } = LAMPS[id];
  return {
    id,
    name,
    label,
    ...(getState(id, keywords[keyword]) ?? UNKNOWN),
  };
}

/** An altitude in degrees. That of the screen is -999 if the TCC does not know it. */
export function formatAltitude(keyword: Keyword | undefined, index = 0) {
  const altitude = getNumber(keyword, index);
  return altitude === undefined || !(altitude > -900)
    ? '?'
    : `${altitude.toFixed(1)}°`;
}
