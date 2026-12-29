/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: EventTracker.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What happens during the night, from the keywords of the actors. Based on the `Log
// Function` script of STUIAdditions.

import type { Reply } from 'renderer/api';
import type { Severity } from 'renderer/components';
import { formatLoadedId, getConfigurationId } from 'renderer/fpsStatus';
import { getGang } from 'renderer/gangStatus';
import { GuiderStatus } from 'renderer/guiderStatus';
import {
  getBoolean,
  getNumber,
  getString,
  getStrings,
  type WithValues,
} from 'renderer/keywords';

export const CATEGORIES = {
  field: 'Field',
  hal: 'HAL',
  guider: 'Guider',
  boss: 'BOSS',
  apogee: 'APOGEE',
  telescope: 'Telescope',
} as const;

export type Category = keyof typeof CATEGORIES;

/** The colour of the events that must be easy to find although nothing is wrong. */
export type Highlight = 'info' | 'success';

export interface NightEvent {
  id: number;
  /** UNIX time, in milliseconds. */
  date: number;
  category: Category;
  text: string;
  detail: string;
  severity: Severity;
  /** Only used if the severity is normal. */
  highlight?: Highlight;
}

interface Extra {
  detail?: string;
  severity?: Severity;
  highlight?: Highlight;
}

type Handler = (keyword: WithValues, reply: Reply) => void;

/** The states of `boss.exposureState` between the start and the end of an exposure. */
const BOSS_ACTIVE = [
  'INTEGRATING',
  'PAUSED',
  'PREREADING',
  'READING',
  'LEGIBLE',
];

/** The default tolerance of `yao mech move`, in microns. */
const YAO_MOTOR_TOLERANCE = 2;

/** What `yao` sends if it cannot read the positions of the motors. */
const YAO_NOT_AVAILABLE = -999;

const HARTMANN_CAMERAS = [
  { spectrograph: 'sp1', number: 1 },
  { spectrograph: 'sp2', number: 2 },
] as const;

/** For example, `45 s`, `5 min 12 s`, or `1 h 3 min`. */
export function formatElapsed(milliseconds: number) {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ${seconds % 60} s`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

function getSigned(value: number) {
  return value > 0 ? `+${value}` : value.toString();
}

function joinTexts(texts: (string | false | undefined)[]) {
  return texts.filter(Boolean).join(', ');
}

/**
 * Finds the events in the replies. The actors repeat the values of their keywords, so it
 * remembers the last ones. The first value of each one is not an event, since it is not
 * known when it changed.
 */
export default class EventTracker {
  private events: NightEvent[] = [];

  private lastId = 0;

  /** The last value of the keywords for which only the changes matter. */
  private readonly last = new Map<string, string>();

  /** When each thing that is running started, or `null` if it is not known. */
  private readonly started = new Map<string, number | null>();

  /** The stages of the macros that HAL has prepared, and then their status. */
  private readonly stages = new Map<string, string[]>();

  private readonly stageStatus = new Map<string, [string, string][]>();

  private motors: number[] | null = null;

  private wasYaoExposing = false;

  /** Whether an exposure of `yao` has ended but has not been read. */
  private isYaoPending = false;

  private bossId: number | undefined;

  private dither: string | undefined;

  /** The results that `hartmann` sends before the final one. */
  private hartmann = new Map<string, WithValues & { failed: boolean }>();

  // The keys are `<sender>.<keyword>`. The copies of old values sent by something else,
  // which are not events, have a different sender.
  private readonly handlers: Record<string, Handler> = {
    'apo.encl25m': (keyword, reply) => {
      const value = getNumber(keyword);
      if (value === undefined || value < 0) return;
      const state = value > 0 ? 'open' : 'closed';
      if (this.hasChanged('enclosure', state)) {
        this.add(reply, 'telescope', `Enclosure ${state}`);
      }
    },
    'mcp.apogeeGang': (keyword, reply) => {
      const { text, severity } = getGang(keyword);
      if (this.hasChanged('gang', text)) {
        const detail = text;
        this.add(reply, 'apogee', 'Gang connector', { detail, severity });
      }
    },
    'jaeger.configuration_loaded': (keyword, reply) => {
      const id = getConfigurationId(keyword);
      // It is sent again if the summary file is created again.
      if (id === undefined || this.last.get('configuration') === `${id}`) {
        return;
      }
      this.last.set('configuration', `${id}`);
      const design = formatLoadedId(keyword, 'design');
      const field = formatLoadedId(keyword, 'field');
      this.add(reply, 'field', `Configuration ${id}`, {
        detail: joinTexts([
          design !== '?' && `design ${design}`,
          field !== '?' && `field ${field}`,
          getBoolean(keyword, 9) && 'cloned',
        ]),
      });
    },
    'jaeger.folded': (keyword, reply) => {
      const isFolded = getBoolean(keyword);
      if (isFolded !== undefined && this.hasChanged('folded', `${isFolded}`)) {
        this.add(reply, 'field', isFolded ? 'FPS folded' : 'FPS unfolded');
      }
    },
    'jaeger.locked': (keyword, reply) => {
      const isLocked = getBoolean(keyword);
      if (isLocked !== undefined && this.hasChanged('locked', `${isLocked}`)) {
        this.add(reply, 'field', isLocked ? 'FPS locked' : 'FPS unlocked', {
          severity: isLocked ? 'error' : 'normal',
        });
      }
    },
    'hal.stages': (keyword) => {
      // Only sent when a macro is about to start.
      const [macro, ...stages] = getStrings(keyword);
      if (macro) this.stages.set(macro, stages);
    },
    'hal.stage_status': (keyword) => {
      const [macro, ...status] = getStrings(keyword);
      if (!macro) return;
      const pairs: [string, string][] = [];
      for (let i = 0; i + 1 < status.length; i += 2) {
        pairs.push([status[i], status[i + 1]]);
      }
      this.stageStatus.set(macro, pairs);
    },
    'hal.running_macros': (keyword, reply) =>
      this.trackRunning('macro', getStrings(keyword), reply),
    'hal.running_scripts': (keyword, reply) =>
      this.trackRunning('script', getStrings(keyword), reply),
    'cherno.guider_status': (keyword, reply) => {
      const bits = Number(getString(keyword) ?? NaN);
      if (Number.isNaN(bits)) return;
      const isRunning = !(bits & GuiderStatus.IDLE);
      const hasFailed = Boolean(bits & GuiderStatus.FAILED);

      if (isRunning) {
        if (this.hasChanged('guider', 'running')) {
          this.started.set('guider', reply.date);
          this.add(reply, 'guider', 'Guider started');
        }
      } else if (this.hasChanged('guider', 'idle')) {
        this.add(
          reply,
          'guider',
          hasFailed ? 'Guider failed' : 'Guider stopped',
          {
            detail: this.takeElapsed('guider', reply),
            severity: hasFailed ? 'error' : 'normal',
          }
        );
      }
    },
    'cherno.offset': (keyword, reply) => {
      const offset = [0, 1, 2].map((index) => getNumber(keyword, index) ?? 0);
      if (this.hasChanged('offset', offset.join())) {
        const [ra, dec, pa] = offset.map(getSigned);
        this.add(reply, 'guider', 'Guider offset', {
          detail: `RA ${ra}″, Dec ${dec}″, PA ${pa}″`,
        });
      }
    },
    'cherno.enabled_axes': (keyword, reply) => {
      const axes = getStrings(keyword).filter(Boolean).join(', ') || 'none';
      if (this.hasChanged('axes', axes)) {
        this.add(reply, 'guider', 'Corrections enabled', {
          detail: axes,
          severity: axes === 'none' ? 'warning' : 'normal',
        });
      }
    },
    'boss.exposureId': (keyword) => {
      this.bossId = getNumber(keyword) ?? this.bossId;
    },
    'boss.exposureState': (keyword, reply) => {
      const state = getString(keyword)?.toUpperCase() ?? '';
      const previous = this.last.get('boss') ?? '';
      this.last.set('boss', state);
      const wasActive = BOSS_ACTIVE.includes(previous);

      if (state === 'INTEGRATING' && previous && !wasActive) {
        const total = getNumber(keyword, 1);
        this.add(reply, 'boss', 'Exposure started', {
          detail: total === undefined ? '' : `${Math.round(total * 10) / 10} s`,
          highlight: 'info',
        });
      } else if (state === 'IDLE' && wasActive) {
        this.add(reply, 'boss', 'Exposure finished', {
          detail: this.bossId === undefined ? '' : `${this.bossId}`,
          highlight: 'success',
        });
      } else if (state === 'ABORTED' && wasActive) {
        this.add(reply, 'boss', 'Exposure aborted', { severity: 'warning' });
      }
    },
    'boss.motorPosition': (keyword, reply) =>
      this.trackMotors(keyword, reply, 'steps'),
    'yao.motor_positions': (keyword, reply) => {
      if (keyword.values.includes(YAO_NOT_AVAILABLE)) return;
      this.trackMotors(keyword, reply, 'µm', YAO_MOTOR_TOLERANCE);
    },
    // The spectrograph at LCO. See `ControllerStatus` in archon.
    'yao.sp2_status_names': (keyword, reply) => {
      const names = getStrings(keyword).map((name) =>
        name.trim().toUpperCase()
      );
      if (names.length === 0) return;
      const isExposing = names.includes('EXPOSING');
      if (this.hasChanged('yao', `${isExposing}`) && isExposing) {
        this.add(reply, 'boss', 'Exposure started', { highlight: 'info' });
      }

      // At the end of the exposure, also if it is aborted, the readout is pending. If it
      // is aborted the controller is then reset, without reading. If the pending state
      // was not received it is not known what happened.
      const isPending = !isExposing && names.includes('READOUT_PENDING');
      const wasPending = this.isYaoPending;
      this.isYaoPending = isPending && (wasPending || this.wasYaoExposing);
      this.wasYaoExposing = isExposing;
      const isRead = names.includes('READING') || names.includes('FETCHING');
      if (wasPending && !isPending && !isExposing && !isRead) {
        this.add(reply, 'boss', 'Exposure aborted', { severity: 'warning' });
      }
    },
    'yao.filenames': (keyword, reply) => {
      const files = getStrings(keyword).map((path) => path.split('/').at(-1));
      this.add(reply, 'boss', 'Exposure finished', {
        detail: files.join(', '),
        highlight: 'success',
      });
    },
    'apogee.ditherPosition': (keyword) => {
      this.dither = getString(keyword, 1);
    },
    'apogee.exposureState': (keyword, reply) => {
      // The actor sends it in lower case, but actorkeys has it capitalised.
      const state = getString(keyword)?.toLowerCase() ?? '';
      const reads = getNumber(keyword, 2);
      const name = getString(keyword, 3);
      if (!this.hasChanged('apogee', `${state} ${name}`)) return;

      if (state === 'exposing') {
        const { dither } = this;
        this.add(reply, 'apogee', 'Exposure started', {
          detail: joinTexts([
            name,
            getString(keyword, 1)?.toLowerCase(),
            reads !== undefined && `${reads} reads`,
            dither !== undefined && dither !== '?' && `dither ${dither}`,
          ]),
          highlight: 'info',
        });
      } else if (state !== 'stopping') {
        const texts: Record<string, string> = {
          done: 'finished',
          stopped: 'stopped',
          failed: 'failed',
        };
        if (!texts[state]) return;
        this.add(reply, 'apogee', `Exposure ${texts[state]}`, {
          detail: name,
          severity:
            state === 'failed'
              ? 'error'
              : state === 'stopped'
                ? 'warning'
                : 'normal',
          highlight: state === 'done' ? 'success' : undefined,
        });
      }
    },
  };

  constructor() {
    for (const { spectrograph, number } of HARTMANN_CAMERAS) {
      for (const name of [
        `r${number}PistonMove`,
        `b${number}RingMove`,
        `${spectrograph}Residuals`,
      ]) {
        this.handlers[`hartmann.${name}`] = ({ values }, reply) => {
          const failed = reply.code === 'w' || reply.code === 'e';
          this.hartmann.set(name, { values, failed });
        };
      }
      // The last one of each spectrograph.
      this.handlers[`hartmann.${spectrograph}AverageMove`] = (move, reply) =>
        this.addHartmann(spectrograph, number, move, reply);
    }
  }

  /** The events in new replies, oldest first. */
  read(replies: readonly Reply[]) {
    this.events = [];
    for (const reply of replies) {
      for (const [name, values] of Object.entries(reply.keywords)) {
        const key = `${reply.sender}.${name}`;
        if (Object.hasOwn(this.handlers, key)) {
          this.handlers[key]({ values }, reply);
        }
      }
    }
    return this.events;
  }

  private add(
    { date }: Reply,
    category: Category,
    text: string,
    { detail = '', severity = 'normal', highlight }: Extra = {}
  ) {
    this.lastId += 1;
    const id = this.lastId;
    this.events.push({
      id,
      date,
      category,
      text,
      detail,
      severity,
      highlight,
    });
  }

  /** Keeps a value. Returns whether it is different from the previous one, if any. */
  private hasChanged(key: string, value: string) {
    const previous = this.last.get(key);
    this.last.set(key, value);
    return previous !== undefined && previous !== value;
  }

  /** Compares the positions of the motors of the collimator with the previous ones. */
  private trackMotors(
    keyword: WithValues,
    reply: Reply,
    unit: string,
    tolerance = 0
  ) {
    const position = [0, 1, 2].map((index) => getNumber(keyword, index));
    if (!position.every((value) => value !== undefined)) return;

    const previous = this.motors ?? position;
    const move = position.map((value, i) => value - previous[i]);
    if (move.every((value) => Math.abs(value) <= tolerance)) {
      // Keeps the previous position, so that several small changes are not missed.
      this.motors = previous;
      return;
    }
    this.motors = position;
    const [a, b, c] = move.map(getSigned);
    this.add(reply, 'boss', 'Collimator moved', {
      detail: `A ${a}, B ${b}, C ${c} ${unit}`,
      highlight: 'info',
    });
  }

  private takeElapsed(key: string, { date }: Reply) {
    const start = this.started.get(key) ?? null;
    this.started.delete(key);
    return start === null ? '' : `after ${formatElapsed(date - start)}`;
  }

  /** Compares the macros or scripts that HAL is running with the previous ones. */
  private trackRunning(
    kind: 'macro' | 'script',
    names: string[],
    reply: Reply
  ) {
    const isFirst = !this.last.has(kind);
    this.last.set(kind, '');
    const running = names.filter(Boolean);
    const getKey = (name: string) => `${kind} ${name}`;
    const label = kind === 'script' ? 'Script ' : '';

    for (const name of running) {
      const key = getKey(name);
      if (this.started.has(key)) continue;
      const stages = this.stages.get(name);
      if (isFirst && !stages) {
        this.started.set(key, null);
        continue;
      }
      this.started.set(key, reply.date);
      this.add(reply, 'hal', `${label}${name} started`, {
        detail: kind === 'macro' ? stages?.join(', ') : '',
      });
    }

    for (const key of this.started.keys()) {
      if (!key.startsWith(`${kind} `)) continue;
      const name = key.slice(kind.length + 1);
      if (running.includes(name)) continue;

      const elapsed = this.takeElapsed(key, reply);
      if (kind === 'script') {
        this.add(reply, 'hal', `Script ${name} ended`, { detail: elapsed });
        continue;
      }
      const status = this.stageStatus.get(name) ?? [];
      this.stages.delete(name);
      this.stageStatus.delete(name);
      const failed = status.filter(([, value]) => value === 'failed');
      const isCancelled = status.some(([, value]) => value === 'cancelled');
      const outcome =
        failed.length > 0 ? 'failed' : isCancelled ? 'cancelled' : 'finished';
      this.add(reply, 'hal', `${name} ${outcome}`, {
        detail: joinTexts([
          failed.length > 0 &&
            `in ${failed.map(([stage]) => stage).join(', ')}`,
          elapsed,
        ]),
        severity:
          outcome === 'failed'
            ? 'error'
            : outcome === 'cancelled'
              ? 'warning'
              : 'normal',
      });
    }
  }

  private addHartmann(
    spectrograph: string,
    number: number,
    move: WithValues,
    reply: Reply
  ) {
    const take = (name: string) => {
      const value = this.hartmann.get(name);
      this.hartmann.delete(name);
      return value;
    };
    const describe = (label: string, value: number | undefined, unit: string) =>
      value !== undefined && `${label} ${value}${unit}`;

    const piston = take(`r${number}PistonMove`);
    const ring = take(`b${number}RingMove`);
    const residuals = take(`${spectrograph}Residuals`);
    this.add(reply, 'boss', `Hartmann ${spectrograph}`, {
      detail: joinTexts([
        describe('average move', getNumber(move), ' steps'),
        describe(`r${number} piston`, getNumber(piston), ' steps'),
        describe(`b${number} ring`, getNumber(ring), '°'),
        describe('residuals r', getNumber(residuals), ' steps'),
        describe('b', getNumber(residuals, 1), '°'),
        // What to do if they are too large, or `OK`.
        getString(residuals, 2),
      ]),
      severity: residuals?.failed ? 'warning' : 'normal',
      highlight: 'info',
    });
  }
}
