/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: positioners.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getBoolean, getNumber, getString } from 'renderer/keywords';
import type { Tone } from 'renderer/components/tones';
import type { Movements } from './trajectory';

export type PositionerState =
  | 'collided'
  | 'notReady'
  | 'disabled'
  | 'offline'
  | 'moving'
  | 'ready'
  | 'missing'
  | 'unknown';

/** In the order of the side panel: ready, and then from the most to the least important. */
export const POSITIONER_STATES: Record<
  PositionerState,
  { label: string; tone: Tone }
> = {
  ready: { label: 'Ready', tone: 'success' },
  collided: { label: 'Collided', tone: 'error' },
  notReady: { label: 'Not initialised', tone: 'error' },
  disabled: { label: 'Disabled', tone: 'warning' },
  offline: { label: 'Offline', tone: 'warning' },
  missing: { label: 'Not connected', tone: 'off' },
  unknown: { label: 'Unknown', tone: 'unknown' },
  moving: { label: 'Moving', tone: 'info' },
};

export interface Positioner {
  id: number;
  state: PositionerState;
  /** In degrees, if they are known. */
  alpha?: number;
  beta?: number;
  /** The status bits that matter to the observers. */
  flags: string[];
  firmware?: string;
  /** The CAN interface and bus. */
  can?: string;
  /** UNIX time, in milliseconds, when the state was known. */
  date?: number;
  /** When the position was known, if it is not from the status. */
  positionDate?: number;
}

/**
 * Some of the bits of the status. See `PositionerStatusV4_1` in `maskbits.py`, in jaeger.
 * They do not fit in the 32 bits of the bitwise operators of the numbers.
 */
const FLAGS: [bigint, string][] = [
  [0x800n, 'Alpha collision'],
  [0x1000n, 'Beta collision'],
  [0x20000n, 'Alpha collision detection disabled'],
  [0x40000n, 'Beta collision detection disabled'],
  [0x10000000n, 'Alpha Hall sensors disabled'],
  [0x20000000n, 'Beta Hall sensors disabled'],
  [0x200000000n, 'Estimated position'],
];
const COLLISION = 0x1800n;
const DISPLACEMENT_COMPLETED = 0x100n;

/** The bits before version 4.1 of the firmware (`PositionerStatusV4_0`). */
const OLD_FLAGS: [bigint, string][] = [
  [0x8000000n, 'Alpha collision'],
  [0x10000000n, 'Beta collision'],
  [0x40000000n, 'Estimated position'],
];
const OLD_COLLISION = 0x18000000n;
const OLD_DISPLACEMENT_COMPLETED = 0x1000000n;

function hasOldFlags(firmware: string | undefined) {
  const version = /^(\d+)\.(\d+)/.exec(firmware ?? '');
  if (!version) return false;
  return Number(version[1]) * 100 + Number(version[2]) < 401;
}

function parseBits(value: string | undefined) {
  return /^0x[0-9a-f]+$/i.test(value ?? '') ? BigInt(value as string) : null;
}

/** jaeger sends -999 if it does not know it. */
function getAngle(keyword: Keyword, index: number) {
  const angle = getNumber(keyword, index);
  return angle === undefined || angle <= -999 ? undefined : angle;
}

/**
 * Reads `jaeger.positioner_status`. See the `status` command in
 * `actor/commands/positioner.py`, in jaeger.
 */
export function parsePositioner(keyword: Keyword): Positioner | undefined {
  const id = getNumber(keyword, 0);
  if (id === undefined) return undefined;

  const alpha = getAngle(keyword, 1);
  const beta = getAngle(keyword, 2);
  const firmware = getString(keyword, 8);
  const interfaceId = getNumber(keyword, 9) ?? -1;
  const bus = getNumber(keyword, 10) ?? -1;
  const isBootloader = getBoolean(keyword, 7) ?? false;

  const isOld = hasOldFlags(firmware);
  // In the bootloader the bits have other meaning.
  const bits = isBootloader ? null : parseBits(getString(keyword, 3));
  const has = (mask: bigint) => bits !== null && (bits & mask) !== 0n;

  const getState = (): PositionerState => {
    // jaeger ignores the collisions of the positioners that are disabled.
    if (getBoolean(keyword, 6)) return 'offline';
    if (getBoolean(keyword, 5)) return 'disabled';
    if (has(isOld ? OLD_COLLISION : COLLISION)) return 'collided';
    if (isBootloader || getBoolean(keyword, 4) === false) return 'notReady';
    if (bits === null) return 'unknown';
    const completed = isOld
      ? OLD_DISPLACEMENT_COMPLETED
      : DISPLACEMENT_COMPLETED;
    return has(completed) ? 'ready' : 'moving';
  };

  const flags = (isOld ? OLD_FLAGS : FLAGS)
    .filter(([mask]) => has(mask))
    .map(([, label]) => label);

  return {
    id,
    state: getState(),
    alpha,
    beta,
    flags: isBootloader ? ['In bootloader mode'] : flags,
    firmware: firmware === '?' ? undefined : firmware,
    can: interfaceId > 0 ? `${interfaceId}, bus ${bus}` : undefined,
    date: keyword.date,
  };
}

export interface PositionerKeywords {
  /** The last `jaeger.positioner_status` of each positioner. */
  statuses: readonly Keyword[];
  /** `jaeger.n_positioners`, which is sent before the status of all of them. */
  count?: Keyword;
  /** `jaeger.manually_disabled` and `jaeger.permanently_disabled`. */
  disabled: readonly (Keyword | undefined)[];
  locked?: Keyword;
  lockedBy?: Keyword;
  /** The last movements, which may be after the last status. */
  movements?: Movements | null;
}

/** Updates the positioners with the results of the movements that are newer. */
function addMovements(
  positioners: Map<number, Positioner>,
  { positions, date, ready, disabled }: Movements
) {
  for (const [id, [alpha, beta]] of positions) {
    const last = positioners.get(id);
    if ((last?.date ?? 0) >= date) continue;
    positioners.set(id, {
      ...last,
      id,
      flags: last?.flags ?? [],
      // jaeger knows its position, so it is connected.
      state: !last || last.state === 'missing' ? 'unknown' : last.state,
      alpha,
      beta,
      positionDate: date,
    });
  }

  for (const [id, readyDate] of ready) {
    const last = positioners.get(id);
    if ((last?.date ?? 0) >= readyDate) continue;
    positioners.set(id, {
      ...last,
      id,
      flags: [],
      state: 'ready',
      date: readyDate,
    });
  }

  // Their status, if there is one, is more reliable.
  for (const id of disabled) {
    const last = positioners.get(id);
    if (last && last.state !== 'unknown') continue;
    positioners.set(id, { ...last, id, flags: [], state: 'disabled' });
  }
}

/** The positioners reported by jaeger, by their ID. */
export function getPositioners(keywords: PositionerKeywords) {
  const { statuses, count, disabled, locked, lockedBy, movements } = keywords;

  const positioners = new Map<number, Positioner>();
  for (const status of statuses) {
    const positioner = parsePositioner(status);
    if (positioner) positioners.set(positioner.id, positioner);
  }

  // Those that were not in the last report, once it is complete, are not connected.
  if (count) {
    const isOld = ({ date = 0 }: Positioner) => date < count.date;
    const old = [...positioners.values()].filter(isOld);
    if (positioners.size - old.length >= (getNumber(count) ?? Infinity)) {
      for (const { id } of old) {
        positioners.set(id, { id, state: 'missing', flags: [] });
      }
    }
  }

  if (movements) addMovements(positioners, movements);

  // The lists are sent when a positioner is disabled, but not when it is enabled again,
  // so they only matter if there is not a newer status.
  for (const list of disabled) {
    if (!list || list.isCopy) continue;
    for (const id of list.values) {
      if (typeof id !== 'number') continue;
      const positioner = positioners.get(id) ?? {
        id,
        state: 'unknown',
        flags: [],
      };
      const isNewer = (positioner.date ?? 0) < list.date;
      if (isNewer && positioner.state !== 'offline') {
        positioners.set(id, { ...positioner, state: 'disabled' });
      }
    }
  }

  // jaeger locks the FPS after a collision, but does not send the status. It can only be
  // unlocked when there are no collisions.
  if (locked && !locked.isCopy && !getBoolean(locked)) {
    for (const [id, positioner] of positioners) {
      const isOld = (positioner.date ?? 0) < locked.date;
      if (isOld && positioner.state === 'collided') {
        positioners.set(id, { ...positioner, state: 'ready', flags: [] });
      }
    }
  }
  if (getBoolean(locked)) {
    for (const id of lockedBy?.values ?? []) {
      if (typeof id !== 'number') continue;
      const positioner = positioners.get(id) ?? { id, flags: [] };
      positioners.set(id, { ...positioner, state: 'collided' });
    }
  }

  return positioners;
}

/**
 * Whether jaeger has reported the positioners. If not, there can still be a few of them,
 * from the lists of those that are disabled.
 */
export function areReported(positioners: ReadonlyMap<number, Positioner>) {
  return [...positioners.values()].some(
    ({ state, date, positionDate }) =>
      state === 'missing' || date !== undefined || positionDate !== undefined
  );
}

/**
 * The positioners while the FPS moves. If it is not known which ones do, it cannot be those
 * that are disabled or have errors.
 */
export function getMovingPositioners(
  positioners: ReadonlyMap<number, Positioner>,
  /** Those in the diagram, in case that they have not been reported. */
  ids: readonly number[],
  /** Those in the trajectory, if it is known. */
  moving?: { has: (id: number) => boolean }
): ReadonlyMap<number, Positioner> {
  const all = [...positioners.values()];
  if (!areReported(positioners)) {
    const missing = ids.filter((id) => !positioners.has(id));
    all.push(
      ...missing.map((id): Positioner => ({ id, state: 'unknown', flags: [] }))
    );
  }
  return new Map(
    all.map((positioner) => {
      const canMove =
        ['ready', 'unknown'].includes(positioner.state) &&
        (moving?.has(positioner.id) ?? true);
      return [
        positioner.id,
        canMove ? { ...positioner, state: 'moving' } : positioner,
      ];
    })
  );
}

/**
 * Whether the positioners have moved after the last positions that are known, for example
 * if the movement failed.
 */
export function areOutdated(
  positioners: ReadonlyMap<number, Positioner>,
  /** `jaeger.move_time`, which is sent when a movement starts. */
  move: Keyword | undefined
) {
  if (!move || move.isCopy) return false;
  const last = getLastDate(positioners);
  return last !== undefined && move.date > last;
}

/** When the positions were known. */
export function getLastDate(positioners: ReadonlyMap<number, Positioner>) {
  let last: number | undefined;
  for (const positioner of positioners.values()) {
    const date = positioner.positionDate ?? positioner.date;
    if (date !== undefined && date > (last ?? 0)) last = date;
  }
  return last;
}
