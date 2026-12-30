/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: systems.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The state of each system in the main window, only to know if something needs attention.
// The details are in the window of each one.

import type { Keyword } from 'renderer/api';
import {
  type Alerts,
  STATUS_COMMAND as ALERTS_COMMAND,
} from 'renderer/Alerts/model';
import { getSeverityColor } from 'renderer/Alerts/severity';
import { getTelemetry, TELEMETRY_KEYWORDS } from 'renderer/Apogee/telemetry';
import * as bossIcc from 'renderer/Boss/environment';
import { getExposureProgress } from 'renderer/Boss/status';
import * as yao from 'renderer/Boss/yao';
import type { Severity } from 'renderer/components';
import type { Tone } from 'renderer/components/tones';
import { getActiveAlerts, IEB_KEYWORDS } from 'renderer/Fps/ieb';
import type { Positioner } from 'renderer/Fps/positioners';
import {
  type FpsState,
  getConfigurationId,
  getFpsCold,
  getFpsState,
} from 'renderer/fpsStatus';
import { describeFit, describeStatus } from 'renderer/Guider/logic';
import { isGuiding, type Limits } from 'renderer/guiderStatus';
import { getNumber, getString, getStrings } from 'renderer/keywords';
import { getAlive, getSemaphore } from 'renderer/Mcp/status';
import { type Interlocks, STATUS_COMMAND as MCP_COMMAND } from 'renderer/plc';
import { getTelescopeState } from 'renderer/Slew/telescope';
import {
  getWindNames,
  readValue,
  WEATHER_SEVERITY,
} from 'renderer/scripts/StartupStatus/status';
import { getAxes, isOnlyStopButton } from 'renderer/tcc';
import { isEnclosureOpen } from 'renderer/Weather/status';

type Keywords = Readonly<Record<string, Keyword | undefined>>;

export interface Detail {
  text: string;
  severity: Severity;
}

export interface System {
  name: string;
  /** The window with more information, or `null` if there is none. */
  window: string | null;
  state: string;
  /** The worst of its details. Unknown if boson cannot tell that it is fine. */
  tone: Tone;
  /** The problems go first. */
  details: Detail[];
}

/** With the name in `tcc` at both observatories. */
export const TCC_KEYWORDS = [
  'tcc.AxePos',
  'tcc.AxisCmdState',
  'tcc.AxisErrCode',
  'tcc.AzStat',
  'tcc.AltStat',
  'tcc.RotStat',
] as const;

const COMMON_KEYWORDS = [
  'cherno.acquisition_valid',
  'cherno.astrometry_fit',
  'cherno.guide_rms',
  'cherno.guider_status',
  'hal.running_macros',
  'hal.running_scripts',
  'jaeger.configuration_loaded',
  'jaeger.folded',
  'jaeger.fps_status',
  'jaeger.locked',
  'jaeger.locked_by',
  'jaeger.manually_disabled',
  'jaeger.n_positioners',
  'jaeger.permanently_disabled',
  ...IEB_KEYWORDS,
  'apogee.exposureState',
  ...TELEMETRY_KEYWORDS,
];

const APO_KEYWORDS = [
  'apo.airTempPT',
  'apo.airtemp',
  'apo.dewpoint',
  'apo.encl25m',
  'apo.humidity',
  'apo.winds',
  'apo.winds25m',
  'boss.exposureState',
  ...bossIcc.ENVIRONMENT_KEYWORDS,
  'mcp.aliveAt',
  'mcp.semaphoreOwner',
];

const LCO_KEYWORDS = ['yao.sp2_status_names', ...yao.ENVIRONMENT_KEYWORDS];

export function getSystemKeywords(observatory: string): string[] {
  const own = observatory === 'LCO' ? LCO_KEYWORDS : APO_KEYWORDS;
  return [...COMMON_KEYWORDS, ...own];
}

/**
 * Those that make the actors send the keywords. They do not change anything, except that
 * `apo` also sends the weather to the TCC, as it does every minute. `camCheck` of `boss` is
 * not one of them, since it can clear errors in the cameras (`camera.py`, in bossICC).
 */
export function getUpdateCommands(observatory: string): string[] {
  const own =
    observatory === 'LCO'
      ? ['lcotcc device status', ...yao.STATUS_COMMANDS]
      : ['tcc show status', MCP_COMMAND, 'apo status', 'boss status'];
  return [
    ...own,
    'jaeger status',
    'cherno status',
    'hal status',
    'apogee status',
    ALERTS_COMMAND,
  ];
}

const UNKNOWN = 'Unknown';

const normal = (text: string): Detail => ({ text, severity: 'normal' });
const warning = (text: string): Detail => ({ text, severity: 'warning' });
const error = (text: string): Detail => ({ text, severity: 'error' });

const SEVERITY_ORDER: Severity[] = ['error', 'warning', 'normal'];

interface SystemOptions {
  name: string;
  window: string | null;
  state: string;
  /** Of the state itself. */
  severity?: Severity;
  /** Whether everything needed to say that it is fine has been received. */
  isKnown?: boolean;
  details: (Detail | false | undefined)[];
}

function createSystem(options: SystemOptions): System {
  const { name, window, state, severity = 'normal', isKnown = true } = options;
  const details = options.details
    .filter((detail) => detail !== false && detail !== undefined)
    .sort(
      (a, b) =>
        SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)
    );
  const severities = [severity, ...details.map((detail) => detail.severity)];
  const worst = SEVERITY_ORDER.find((item) => severities.includes(item));
  const getTone = (): Tone => {
    if (worst === 'error' || worst === 'warning') return worst;
    return isKnown && state !== UNKNOWN ? 'success' : 'unknown';
  };
  return { name, window, state, tone: getTone(), details };
}

/** `goto_field` as `Goto field`. */
function toSentence(name: string) {
  const text = name.replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A few names, and how many others there are. */
function joinNames(names: readonly string[], max = 3) {
  const extra = names.length - max;
  const shown = names.slice(0, max).join(', ');
  return extra > 0 ? `${shown}, and ${extra} more` : shown;
}

export function getTcc(keywords: Keywords, observatory: string): System {
  const states = keywords['tcc.AxisCmdState'];
  const axes = getAxes(keywords);
  // The telescope is often halted, which is not a problem unless the TCC says why. When it
  // is parked a stop button is usually pressed, so that is only a warning, without its
  // consequences. The status window has all of them.
  const problems = axes.flatMap((axis) => {
    const { name, state, errorText, errorColor, status } = axis;
    if (
      state === 'Halted' &&
      errorColor !== 'error' &&
      isOnlyStopButton(keywords[`tcc.${name}Stat`])
    )
      return [{ name, ...warning('Stop button') }];
    const texts = [
      errorColor === 'error' && errorText,
      status.severity === 'error' && status.text,
    ].filter((text) => text !== false);
    return texts.length > 0 ? [{ name, ...error(texts.join(', ')) }] : [];
  });
  // Only once if several axes have the same one, and without their names if all do.
  const available = axes.filter(({ state }) => state !== 'NotAvailable');
  const texts = [...new Set(problems.map(({ text }) => text))];
  const details = texts.map((text) => {
    const same = problems.filter((problem) => problem.text === text);
    const names = same.map(({ name }) => name).join(', ');
    return {
      text: same.length === available.length ? text : `${names}: ${text}`,
      severity: same.some(({ severity }) => severity === 'error')
        ? ('error' as const)
        : ('warning' as const),
    };
  });
  // `lcotcc` does not send the errors of the axes (`getTCCKWDict` in `tcsDevice.py`, in
  // lcoTCC), so at LCO this only means that its status is being received.
  const needed =
    observatory === 'LCO'
      ? (['tcc.AxisCmdState', 'tcc.AxePos'] as const)
      : (['tcc.AxisErrCode'] as const);
  return createSystem({
    name: 'TCC',
    window: 'status',
    state: getTelescopeState(states).text,
    isKnown: needed.every((name) => keywords[name] !== undefined),
    details: [
      ...details,
      keywords['tcc.AxePos'] &&
        normal(
          axes
            .filter(({ position }) => position !== '-')
            .map(({ name, position }) =>
              position === '?' ? `${name} ?` : `${name} ${position}°`
            )
            .join(', ')
        ),
    ],
  });
}

const AXES = ['azimuth', 'altitude', 'rotator'];

/** Whether the interlocks and the MCP allow moving the telescope. Only at APO. */
export function getTelescope(
  keywords: Keywords,
  interlocks: Pick<Interlocks, 'getState'>,
  now: number
): System {
  const states = AXES.map((axis) => interlocks.getState(axis));
  const blocked = AXES.filter((_, index) => states[index] === false);
  const isKnown = !states.includes(undefined);
  const { owner } = getSemaphore(keywords['mcp.semaphoreOwner']);
  const name = owner?.split(':')[0];
  const isAlive = getAlive(keywords['mcp.aliveAt'], now, true);

  return createSystem({
    name: 'Telescope',
    window: 'interlocks',
    state: blocked.length > 0 ? 'Blocked' : isKnown ? 'Can move' : UNKNOWN,
    details: [
      isAlive.severity === 'error' && error('MCP not responding'),
      // It is not an error, since it is normal while nobody is observing.
      blocked.length > 0 && warning(`Interlocks: ${blocked.join(', ')}`),
      name !== undefined &&
        (['TCC', 'None'].includes(name) ? normal : warning)(
          `Semaphore: ${name}`
        ),
    ],
  });
}

/** The enclosure and the weather. Only at APO. */
export function getEnclosure(keywords: Keywords): System {
  const isOpen = isEnclosureOpen(keywords);
  // From the weather station, since the sensors of the telescope are not reliable.
  const air = readValue(keywords['apo.airtemp']);
  const dewPoint = readValue(keywords['apo.dewpoint']);
  const humidity = readValue(keywords['apo.humidity']);
  const wind = readValue(keywords[getWindNames(keywords).speed]);
  const difference =
    air === undefined || dewPoint === undefined ? undefined : air - dewPoint;

  const describe = (
    value: number | undefined,
    name: keyof typeof WEATHER_SEVERITY,
    format: (value: number) => string
  ) =>
    value !== undefined && {
      text: format(value),
      severity: WEATHER_SEVERITY[name](value),
    };

  return createSystem({
    name: 'Enclosure',
    window: 'weather',
    state: isOpen === undefined ? UNKNOWN : isOpen ? 'Open' : 'Closed',
    isKnown: ![humidity, wind, difference].includes(undefined),
    details: [
      air !== undefined && normal(`Temp. ${air.toFixed(1)} °C`),
      describe(humidity, 'humidity', (value) => `RH ${value.toFixed(0)} %`),
      describe(wind, 'wind', (value) => `Wind ${value.toFixed(0)} mph`),
      // Only if it is a problem, which is when they are within 5 °C.
      difference !== undefined &&
        WEATHER_SEVERITY.dewPoint(difference) !== 'normal' &&
        describe(
          difference,
          'dewPoint',
          (value) => `${value.toFixed(1)} °C over dew point`
        ),
    ],
  });
}

const FPS_STATES: Record<FpsState, string> = {
  locked: 'Locked',
  moving: 'Moving',
  folded: 'Folded',
  configured: 'Configured',
};

export function getFps(
  keywords: Keywords,
  positioners: ReadonlyMap<number, Positioner>
): System {
  const status = keywords['jaeger.fps_status'];
  const folded = keywords['jaeger.folded'];
  const locked = keywords['jaeger.locked'];
  const state = getFpsState(status, folded, locked);
  const id = getConfigurationId(keywords['jaeger.configuration_loaded']);
  const cold = getFpsCold(status);

  const count = (...states: Positioner['state'][]) =>
    [...positioners.values()].filter((item) => states.includes(item.state))
      .length;
  const collided = count('collided');
  const notReady = count('notReady');
  // The server may only remember the status of some of them.
  const total = getNumber(keywords['jaeger.n_positioners']);
  const isComplete =
    total !== undefined && total > 0 && positioners.size >= total;

  return createSystem({
    name: 'FPS',
    window: 'FPS',
    state: state ? FPS_STATES[state] : UNKNOWN,
    severity: state === 'locked' ? 'error' : 'normal',
    isKnown: [status, folded, locked].every((item) => item !== undefined),
    details: [
      collided > 0 && error(`${collided} collided`),
      notReady > 0 && error(`${notReady} not initialised`),
      ...getActiveAlerts(keywords).map(({ label, tone }) => ({
        text: label,
        severity: tone,
      })),
      cold !== undefined && warning(cold),
      state === 'configured' &&
        id !== undefined &&
        normal(`Configuration ${id}`),
      // There are always some, so it is not a warning.
      isComplete && normal(`${count('disabled', 'offline')} robots disabled`),
    ],
  });
}

export function getHal(keywords: Keywords): System {
  const macros = keywords['hal.running_macros'];
  const running = getStrings(macros).filter(Boolean).map(toSentence);
  const scripts = getStrings(keywords['hal.running_scripts']).filter(Boolean);
  return createSystem({
    name: 'HAL',
    window: 'HAL',
    state: !macros ? UNKNOWN : running.length > 0 ? 'Running' : 'Idle',
    details: [
      running.length > 0 && normal(running.join(', ')),
      scripts.length > 0 && normal(`Script ${scripts.join(', ')}`),
    ],
  });
}

const COLOR_SEVERITY = {
  success: 'normal',
  warning: 'warning',
  error: 'error',
} as const;

export function getGuider(
  keywords: Keywords,
  limits: { rms: Limits; fwhm: Limits }
): System {
  const status = keywords['cherno.guider_status'];
  const { text, color } = describeStatus(status);
  const { rms, fwhm } = describeFit(
    keywords['cherno.acquisition_valid'],
    keywords['cherno.guide_rms'],
    keywords['cherno.astrometry_fit'],
    limits
  );
  // Otherwise they are from the last field.
  const badges = isGuiding(status) ? [rms, fwhm] : [];
  return createSystem({
    name: 'Guider',
    window: 'guider',
    state: text,
    severity: color === 'error' ? 'error' : 'normal',
    details: badges
      .filter((badge) => badge !== null)
      .map((badge) => ({
        text: badge.text,
        severity: COLOR_SEVERITY[badge.color ?? 'success'],
      })),
  });
}

/** From `boss` at APO and `yao` at LCO. */
export function getBoss(keywords: Keywords, observatory: string): System {
  const describe = (readings: bossIcc.Reading[]) => {
    const { label, unit, values } = readings[0];
    const isReceived = values.some(({ text }) => text !== '?');
    return (
      isReceived &&
      normal(`${label} ${values.map(({ text }) => text).join(', ')} ${unit}`)
    );
  };

  if (observatory === 'LCO') {
    const status = keywords['yao.sp2_status_names'];
    const camera = yao.getCameraState(status);
    const power = yao.getPowerState(status);
    const problems = yao.getProblems(keywords);
    return createSystem({
      name: 'BOSS',
      window: 'boss',
      state: camera.label,
      severity: camera.severity,
      isKnown: problems !== undefined && power.label !== UNKNOWN,
      details: [
        power.severity !== 'normal' && {
          text: `CCD power ${power.label.toLowerCase()}`,
          severity: power.severity,
        },
        problems !== undefined &&
          problems.length > 0 &&
          error(`Out of range: ${joinNames(problems)}`),
        describe(yao.getReadings(keywords)),
      ],
    });
  }

  const problems = bossIcc.getProblems(keywords['boss.camCheck']);
  const bySeverity = (severity: Severity) =>
    (problems ?? []).filter(
      (name) => bossIcc.getProblemSeverity(name) === severity
    );
  const errors = bySeverity('error');
  const warnings = bySeverity('warning');
  return createSystem({
    name: 'BOSS',
    window: 'boss',
    state: getExposureProgress(keywords['boss.exposureState']?.values, 0).label,
    isKnown: problems !== undefined,
    details: [
      errors.length > 0 && error(joinNames(errors)),
      warnings.length > 0 && warning(joinNames(warnings)),
      describe(
        bossIcc.getReadings(
          keywords as Parameters<typeof bossIcc.getReadings>[0]
        )
      ),
    ],
  });
}

export function getApogee(keywords: Keywords): System {
  const telemetry = getTelemetry(
    Object.fromEntries(
      TELEMETRY_KEYWORDS.map((name) => [name, keywords[name]?.values])
    )
  );
  const state = getString(keywords['apogee.exposureState']);
  return createSystem({
    name: 'APOGEE',
    window: 'apogee',
    state: state ? toSentence(state) : UNKNOWN,
    isKnown: telemetry.consistent && telemetry.summary !== UNKNOWN,
    details: telemetry.rows
      .filter(
        ({ sensor, current, severity }) =>
          severity !== 'normal' ||
          (['Vacuum', 'LN2'].includes(sensor) && current !== '?')
      )
      .map(({ sensor, current, units, severity }) => ({
        text: `${sensor} ${current} ${units}`.trim(),
        severity,
      })),
  });
}

/** Those that are disabled do not count, and somebody already knows about the acknowledged. */
export function getAlerts(alerts: Alerts, isReceived: boolean): System {
  const active = isReceived
    ? Object.values(alerts).filter(({ isEnabled }) => isEnabled)
    : [];
  const pending = active.filter(({ isAcknowledged }) => !isAcknowledged);
  const getIds = (color: string | undefined) =>
    pending
      .filter(({ severity }) => getSeverityColor(severity) === color)
      .map(({ alertId }) => alertId);
  const [errors, warnings, others] = ['error', 'warning', undefined].map(
    getIds
  );
  const acknowledged = active.length - pending.length;
  return createSystem({
    name: 'Alerts',
    window: 'alerts',
    state: !isReceived
      ? UNKNOWN
      : active.length > 0
        ? `${active.length} active`
        : 'None',
    // Tron does not remember the details of the alerts.
    isKnown: pending.every(({ severity }) => severity !== '?'),
    details: [
      errors.length > 0 && error(joinNames(errors)),
      warnings.length > 0 && warning(joinNames(warnings)),
      others.length > 0 && normal(joinNames(others)),
      acknowledged > 0 && normal(`${acknowledged} acknowledged`),
    ],
  });
}

/** The percentage that is used from which a disk is a problem. */
const MAX_DISK_USED = 90;

/**
 * How much of each disk of the hub is used. Only at APO. The actor sends them one by one, as
 * the host, which is always the same, the mount point, the size, and the free space. In
 * actorkeys the last two are the used and free space, but see `actor.py` in apoActor.
 */
export function getDisk(history: readonly Keyword[]): System {
  const used = new Map<string, number | undefined>();
  for (const keyword of history) {
    const path = getString(keyword, 1);
    const size = readValue(keyword, 2);
    const free = readValue(keyword, 3);
    // The root does not have the data.
    if (!path || path === '/') continue;
    const isValid = size !== undefined && free !== undefined && size > 0;
    used.set(path, isValid ? (1 - free / size) * 100 : undefined);
  }

  return createSystem({
    name: 'Disk',
    window: null,
    // The details say everything.
    state: used.size === 0 ? UNKNOWN : '-',
    isKnown: ![...used.values()].includes(undefined),
    details: [...used]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([path, value]) => {
        if (value === undefined) return normal(`${path} ?`);
        const text = `${path} ${value.toFixed(0)}%`;
        return value > MAX_DISK_USED ? error(text) : normal(text);
      }),
  });
}

/** What to look at first, for the title of the table. */
export function getSummary(systems: readonly System[]): Detail {
  const count = (tone: Tone) =>
    systems.filter((system) => system.tone === tone).length;
  const [errors, warnings, unknown] = [
    count('error'),
    count('warning'),
    count('unknown'),
  ];
  const texts = [
    errors > 0 && `${errors} with errors`,
    warnings > 0 && `${warnings} with warnings`,
    unknown > 0 && `${unknown} not known`,
  ].filter((text) => text !== false);
  return {
    text: texts.join(', ') || 'No problems',
    severity: errors > 0 ? 'error' : warnings > 0 ? 'warning' : 'normal',
  };
}
