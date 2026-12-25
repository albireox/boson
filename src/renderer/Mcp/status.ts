/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: status.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What the MCP window shows, from the values of the keywords. Their meaning is in
// actorkeys, and in the code of the MCP (`dc.c` and `mcp_global.c`).

import type { Keyword } from 'renderer/api';
import type { Severity } from 'renderer/components';
import type { Tone } from 'renderer/components/tones';
import { getNumber, getString } from 'renderer/keywords';

export type Keywords = Readonly<Record<string, Keyword | undefined>>;

/** A boolean, which can also be sent as 0 or 1. */
export function getFlag(keyword: Keyword | undefined, index = 0) {
  const value = keyword?.values[index];
  const text = String(value).toLowerCase();
  if (['true', '1', 't'].includes(text)) return true;
  return ['false', '0', 'f'].includes(text) ? false : undefined;
}

/** Two bits, such as `01`. They may arrive as a number, without the zeros. */
function getPair(keyword: Keyword | undefined, index = 0) {
  const text = getString(keyword, index)?.padStart(2, '0');
  return text && /^[01]{2}$/.test(text) ? text : undefined;
}

export type PetalState = 'open' | 'closed' | 'moving' | 'invalid' | 'unknown';

const PETAL_STATES: Record<string, PetalState> = {
  '00': 'moving',
  '01': 'closed',
  '10': 'open',
  '11': 'invalid',
};

export const PETALS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export function getPetals(keyword: Keyword | undefined): PetalState[] {
  return PETALS.map(
    (petal) => PETAL_STATES[getPair(keyword, petal - 1) ?? ''] ?? 'unknown'
  );
}

/** For example, `Closed` or `6 open, 2 moving`. */
export function describePetals(petals: readonly PetalState[]) {
  const states = [...new Set(petals)];
  if (states.length === 1) {
    return `${states[0].charAt(0).toUpperCase()}${states[0].slice(1)}`;
  }
  return states
    .map((state) => {
      const count = petals.filter((petal) => petal === state).length;
      return `${count} ${state}`;
    })
    .join(', ');
}

/** The petals are only a problem if they are not where they were commanded to be. */
export function getPetalsTone(
  petals: readonly PetalState[],
  commandedOpen: boolean | undefined
): Tone {
  if (petals.includes('invalid')) return 'error';
  if (petals.includes('unknown')) return 'unknown';
  if (petals.includes('moving')) return 'info';
  if (petals.includes('open') && petals.includes('closed')) return 'warning';
  const isOpen = petals[0] === 'open';
  if (commandedOpen !== undefined && isOpen !== commandedOpen) return 'warning';
  return isOpen ? 'success' : 'off';
}

export const LAMP_IDS = ['ff', 'ne', 'hgcd', 'uv', 'wht'] as const;

export type LampId = (typeof LAMP_IDS)[number];

// The capital letters are those that the MCP sends, which are not always as in actorkeys.
const LAMPS: Record<
  LampId,
  { name: string; label: string; measured?: string; commanded: string }
> = {
  ff: {
    name: 'Flat field',
    label: 'FF',
    measured: 'mcp.ffLamp',
    commanded: 'mcp.ffLampCommandedOn',
  },
  ne: {
    name: 'Neon',
    label: 'Ne',
    measured: 'mcp.NeLamp',
    commanded: 'mcp.NeLampCommandedOn',
  },
  hgcd: {
    name: 'HgCd',
    label: 'HgCd',
    measured: 'mcp.HgCdLamp',
    commanded: 'mcp.HgCdLampCommandedOn',
  },
  uv: { name: 'UV', label: 'UV', commanded: 'mcp.UVLampCommandedOn' },
  wht: { name: 'White', label: 'WHT', commanded: 'mcp.whtLampCommandedOn' },
};

export interface Lamp {
  id: LampId;
  name: string;
  label: string;
  /** There is no sensor for some of the lamps. */
  isMeasured: boolean;
  isCommandedOn: boolean | undefined;
  /** For each of the four lamps, whether it is on, or should be if it is not measured. */
  states: (boolean | undefined)[];
  tones: Tone[];
  text: string;
  tone: Tone;
}

export function getLamp(id: LampId, keywords: Keywords): Lamp {
  const { name, label, measured, commanded } = LAMPS[id];
  const isCommandedOn = getFlag(keywords[commanded]);
  const isMeasured = measured !== undefined;
  const states = [0, 1, 2, 3].map((index) =>
    isMeasured ? getFlag(keywords[measured], index) : isCommandedOn
  );
  const tones = states.map((state): Tone => {
    if (state === undefined) return 'unknown';
    // They need some time to turn on.
    if (isCommandedOn !== undefined && state !== isCommandedOn) {
      return 'warning';
    }
    return state ? 'reading' : 'off';
  });

  const count = states.filter(Boolean).length;
  const getText = () => {
    if (states.includes(undefined)) return 'Unknown';
    if (count === 0) return 'Off';
    return count === states.length ? 'On' : `${count} of 4`;
  };
  const tone =
    (['unknown', 'warning'] as const).find((item) => tones.includes(item)) ??
    tones[0];

  return {
    id,
    name,
    label,
    isMeasured,
    isCommandedOn,
    states,
    tones,
    text: getText(),
    tone,
  };
}

interface Text {
  text: string;
  severity: Severity;
}

const NOT_KNOWN: Text = { text: '?', severity: 'normal' };

const GANG_POSITIONS: Record<number, string> = {
  0: 'Unknown',
  1: 'Disconnected',
  2: 'At cartridge',
  4: 'Podium',
  12: 'Podium, dense',
  17: 'Disconnected, FPI',
  18: 'FPS, FPI',
  20: 'Podium, sparse',
  28: 'Podium, dense, FPI',
  36: 'Podium, 1 m',
  52: 'Podium, 1 m, FPI',
};

export function getGang(keyword: Keyword | undefined): Text {
  const position = getNumber(keyword);
  if (position === undefined) return NOT_KNOWN;
  const text = GANG_POSITIONS[position];
  return {
    text: text ?? `Unknown (${position})`,
    severity: text && position > 1 && position !== 17 ? 'normal' : 'warning',
  };
}

export function getInstrument(
  number: Keyword | undefined,
  isConsistent: Keyword | undefined
): Text {
  const value = getNumber(number);
  if (value === undefined) return NOT_KNOWN;
  if (value < 0 || getFlag(isConsistent) === false) {
    return { text: 'Inconsistent', severity: 'error' };
  }
  if (value === 0) return { text: 'None', severity: 'normal' };
  return {
    text: value === 19 ? 'Engineering camera' : value.toString(),
    severity: 'normal',
  };
}

/**
 * Whether the telescope touches the windscreen, from the switches at each side. The MCP
 * also has keywords for this (`azWindscreenTouched`), but it sends them with the state
 * before the change.
 */
export function getWindscreen(
  switches: { side: string; isTouched: boolean | undefined }[]
): Text {
  const touched = switches.filter(({ isTouched }) => isTouched);
  if (touched.length > 0) {
    const sides = touched.map(({ side }) => side).join(' and ');
    return { text: `Touched, ${sides}`, severity: 'error' };
  }
  return switches.some(({ isTouched }) => isTouched === undefined)
    ? NOT_KNOWN
    : { text: 'Clear', severity: 'normal' };
}

export interface Counterweight {
  id: number;
  /** Between 0 and 1000. */
  position: number | undefined;
  text: string;
  tone: Tone;
}

/** The position of the PLC divided by 32.768 (`plc_cw` in `dc.c`). */
export const MAX_COUNTERWEIGHT = 1000;

export function getCounterweights(keywords: Keywords): Counterweight[] {
  return [0, 1, 2, 3].map((index) => {
    const position = getNumber(keywords['mcp.cwPositions'], index);
    const limits = getString(keywords['mcp.cwStatus'], index);
    const getState = (): [string, Tone] => {
      if (position === undefined) return ['Unknown', 'unknown'];
      if (limits === 'LU') return ['Invalid limits', 'error'];
      if (limits === 'L.') return ['Lower limit', 'warning'];
      if (limits === '.U') return ['Upper limit', 'warning'];
      return ['In range', 'success'];
    };
    const [text, tone] = getState();
    return { id: index + 1, position, text, tone };
  });
}

/** Its messages arrive each minute (`aliveAt`), and it may have missed one. */
const ALIVE_LIMIT = 150_000;

/** If the MCP does not send that it is alive. The time is that of this computer. */
export function getAlive(
  keyword: Keyword | undefined,
  now: number,
  isCurrent: boolean
): Text {
  // It is not known when the copies were sent.
  if (!keyword || !isCurrent || keyword.isCopy) return NOT_KNOWN;
  return now - keyword.date > ALIVE_LIMIT
    ? { text: 'Not responding', severity: 'error' }
    : { text: 'Running', severity: 'normal' };
}
