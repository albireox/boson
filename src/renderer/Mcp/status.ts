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
import { isProblem, type Tone } from 'renderer/components/tones';
import { getFlag, getNumber, getString, getStrings } from 'renderer/keywords';
import { getBuildingStatus } from 'renderer/Interlocks/hardware';
import { getDescription, type Interlocks } from 'renderer/plc';

export type Keywords = Readonly<Record<string, Keyword | undefined>>;

/** Two bits, such as `01`. They may arrive as a number, without the zeros. */
function getPair(keyword: Keyword | undefined, index = 0) {
  const text = getString(keyword, index)?.padStart(2, '0');
  return text && /^[01]{2}$/.test(text) ? text : undefined;
}

export type PetalState =
  | 'open'
  | 'closed'
  | 'moving'
  /** It has been moving for too long. */
  | 'stuck'
  /** Neither of its two bits is on. */
  | 'noSignal'
  | 'unknown';

/**
 * The bits for open and closed. Both are on while a petal moves, although actorkeys says
 * that this is not valid. Both are off in all the petals at once when they seem to lose the
 * power, such as after the emergency stops, and never in a normal move. This is what the
 * logs of the MCP have (2026-12-20 to 2026-12-29).
 */
const PETAL_STATES: Record<string, PetalState> = {
  '00': 'noSignal',
  '01': 'closed',
  '10': 'open',
  '11': 'moving',
};

/**
 * Maximum time that the petals move, in milliseconds. In the same logs each one usually
 * takes 7 seconds, and the slowest one, in almost 400 moves of the eight, took 40.
 */
const MOVE_LIMIT = 60_000;

const PETAL_LABELS: Record<PetalState, string> = {
  open: 'open',
  closed: 'closed',
  moving: 'moving',
  stuck: 'stuck',
  noSignal: 'no signal',
  unknown: 'unknown',
};

export function getPetalLabel(state: PetalState) {
  return PETAL_LABELS[state];
}

export const PETALS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** The MCP sends the state when it changes. The time is that of this computer. */
export function getPetals(
  keyword: Keyword | undefined,
  now: number
): PetalState[] {
  const isLate = keyword !== undefined && now - keyword.date > MOVE_LIMIT;
  return PETALS.map((petal) => {
    const state = PETAL_STATES[getPair(keyword, petal - 1) ?? ''] ?? 'unknown';
    return state === 'moving' && isLate ? 'stuck' : state;
  });
}

/** For example, `Closed` or `6 open, 2 moving`. */
export function describePetals(petals: readonly PetalState[]) {
  const states = [...new Set(petals)];
  if (states.length === 1) {
    const label = getPetalLabel(states[0]);
    return `${label.charAt(0).toUpperCase()}${label.slice(1)}`;
  }
  return states
    .map((state) => {
      const count = petals.filter((petal) => petal === state).length;
      return `${count} ${getPetalLabel(state)}`;
    })
    .join(', ');
}

/** The petals are only a problem if they are not where they were commanded to be. */
export function getPetalsTone(
  petals: readonly PetalState[],
  commandedOpen: boolean | undefined
): Tone {
  if (petals.includes('stuck') || petals.includes('noSignal')) return 'warning';
  if (petals.includes('unknown')) return 'unknown';
  if (petals.includes('moving')) return 'info';
  if (petals.includes('open') && petals.includes('closed')) return 'warning';
  const isOpen = petals[0] === 'open';
  if (commandedOpen !== undefined && isOpen !== commandedOpen) return 'warning';
  return isOpen ? 'success' : 'off';
}

/**
 * Why the interlocks do not allow opening the petals. Undefined if they do, if it is not
 * known, or if some are already open.
 */
export function getPetalsBlockedReason(
  petals: readonly PetalState[],
  interlocks: Interlocks
) {
  if (interlocks.getState('ff_screen_open_ok') !== false) return undefined;
  if (petals.includes('open')) return undefined;
  const causes = interlocks
    .getCauses('ff_screen_open_ok')
    // The manual controls could also open them, but are not used.
    .filter(({ name }) => name !== 'man_ff_scrn_opn_cmd')
    .map(({ name }) => getDescription(name) || name);
  const message = 'The interlocks do not allow opening the petals';
  return causes.length > 0 ? `${message}: ${causes.join(', ')}` : message;
}

/**
 * Who can move the axes, from `mcp.semaphoreOwner`: `TCC:0:0`, `None:0:0`, or the name,
 * type, and port of a connection (`sem_cmd_port_owner` in `comm.c`).
 */
export function getSemaphore(keyword: Keyword | undefined) {
  const owner = getString(keyword) || undefined;
  const name = owner?.split(':')[0];
  return {
    owner,
    /** Why it cannot be given. The MCP does not say if the owner is the hub. */
    giveBlockedReason:
      name === 'TCC'
        ? 'The TCC already has the semaphore'
        : name === 'None'
          ? 'Nobody has the semaphore'
          : undefined,
  };
}

/** What can go wrong by stealing the semaphore now. Only with values that are current. */
export function getStealWarnings(
  keywords: Keywords,
  isExposing: boolean,
  isGuiding: boolean
) {
  const { owner, giveBlockedReason } = getSemaphore(
    keywords['mcp.semaphoreOwner']
  );
  const states = getStrings(keywords['tcc.AxisCmdState']);
  const isMoving = states.some((state) =>
    ['Slewing', 'Tracking', 'Drifting'].includes(state)
  );
  return [
    owner && !giveBlockedReason && `The semaphore is owned by ${owner}.`,
    isMoving && 'The TCC is moving the telescope.',
    isExposing && 'A spectrograph is exposing.',
    isGuiding && 'The guider is running.',
  ].filter((warning) => typeof warning === 'string');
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

const NOT_KNOWN: Text = { text: 'Unknown', severity: 'normal' };

/** What the MCP reports, by its number. The FPS uses that of one of the old cartridges. */
const INSTRUMENTS: Record<number, string> = {
  0: 'None',
  10: 'FPS',
  19: 'Engineering camera',
};

export function getInstrument(
  number: Keyword | undefined,
  isConsistent: Keyword | undefined
): Text {
  const value = getNumber(number);
  if (value === undefined) return NOT_KNOWN;
  if (value < 0 || getFlag(isConsistent) === false) {
    return { text: 'Inconsistent', severity: 'error' };
  }
  return { text: INSTRUMENTS[value] ?? value.toString(), severity: 'normal' };
}

/**
 * The version of the tables with the positions of the fiducials. There is one for each axis,
 * which should have the same version.
 */
export function getFiducialsVersion(
  version: Keyword | undefined,
  areEqual: Keyword | undefined
): Text {
  if (getFlag(areEqual) === false) {
    return { text: 'Different for each axis', severity: 'warning' };
  }
  const text = getString(version);
  return text ? { text, severity: 'normal' } : NOT_KNOWN;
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

/** The building, from its switches, as in the interlocks window. */
export function getEnclosure(interlocks: Interlocks): Text {
  const { text, tone } = getBuildingStatus(interlocks);
  return {
    text,
    severity: isProblem(tone) ? tone : 'normal',
  };
}

export interface Counterweight {
  id: number;
  /** Between 0 and 1000, the position of the PLC divided by 32.768 (`plc_cw` in `dc.c`). */
  position: number | undefined;
  text: string;
  tone: Tone;
}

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
