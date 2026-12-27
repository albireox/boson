/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: status.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What to check at the start of the night, with the limits of the `Status` script of
// STUIAdditions.

import type { Keyword } from 'renderer/api';
import { formatSignificant } from 'renderer/Apogee/telemetry';
import type { Severity } from 'renderer/components';
import { areReported, type Positioner } from 'renderer/Fps/positioners';
import { getNumber, getString } from 'renderer/keywords';
import { getInstrument } from 'renderer/Mcp/status';

export const UPDATE_COMMANDS = ['boss status', 'jaeger status'] as const;

export const STATUS_KEYWORDS = [
  'apo.airtemp',
  'apo.dewpoint',
  'apo.humidity',
  'apo.windd',
  'apo.windd25m',
  'apo.winds',
  'apo.winds25m',
  'apogee.ln2Level',
  'apogee.vacuum',
  'boss.SP1B2CCDTempNom',
  'boss.SP1B2CCDTempRead',
  'boss.SP1R0CCDTempNom',
  'boss.SP1R0CCDTempRead',
  'boss.SP1SecondaryDewarPress',
  'boss.motorPosition',
  'boss.sp1Temp',
  'jaeger.n_positioners',
  'mcp.cwPositions',
  'mcp.instrumentNum',
  'mcp.instrumentNumConsistent',
  'mcp.semaphoreOwner',
  'tcc.AirTemp',
  'tcc.ObjArcOff',
  'tcc.SecFocus',
] as const;

type Name = (typeof STATUS_KEYWORDS)[number];
type Keywords = Record<Name, Keyword | undefined>;

export interface StatusRow {
  label: string;
  text: string;
  /** What the value should be, if there is a limit. */
  expected?: string;
  severity: Severity;
  /** Those that must be current for the value to be. */
  keywords: (Keyword | undefined)[];
}

export interface StatusGroup {
  title: string;
  rows: StatusRow[];
}

type GetSeverity = (value: number) => Severity;

const above =
  (warning: number, error: number): GetSeverity =>
  (value) =>
    value > error ? 'error' : value > warning ? 'warning' : 'normal';

const below =
  (warning: number, error: number): GetSeverity =>
  (value) =>
    value <= error ? 'error' : value < warning ? 'warning' : 'normal';

/** Also used in the main window. The dew point is how far it is from the temperature. */
export const WEATHER_SEVERITY = {
  humidity: above(75, 85),
  dewPoint: below(5, 2.5),
  wind: above(30, 35),
};

const VACUUM_LIMIT = 1.1e-6;
/** Of the temperatures of the CCDs and the pressure of the nitrogen. */
const TOLERANCE = 5;
const LN2_PRESSURE = 10;

const near =
  (nominal: number | undefined): GetSeverity =>
  (value) =>
    nominal !== undefined && Math.abs(value - nominal) > TOLERANCE
      ? 'error'
      : 'normal';

/** Some of the actors send -999 for what they do not know. */
export function readValue(keyword: Keyword | undefined, index = 0) {
  const value = getNumber(keyword, index);
  return value === undefined || !Number.isFinite(value) || value === -999
    ? undefined
    : value;
}

/**
 * The keywords with the wind, at the telescope or, if it is not known, at the site. The
 * current version of `apo` (4.1) never knows the first one.
 */
export function getWindNames(
  keywords: Readonly<Record<string, Keyword | undefined>>
) {
  return readValue(keywords['apo.winds25m']) === undefined
    ? ({ speed: 'apo.winds', direction: 'apo.windd' } as const)
    : ({ speed: 'apo.winds25m', direction: 'apo.windd25m' } as const);
}

export function getStatus(
  keywords: Keywords,
  positioners: ReadonlyMap<number, Positioner>
): StatusGroup[] {
  const getRow = (
    label: string,
    value: number | undefined,
    names: Name[],
    options: {
      format: (value: number) => string;
      expected?: string;
      getSeverity?: GetSeverity;
    }
  ): StatusRow => ({
    label,
    text: value === undefined ? '?' : options.format(value),
    expected: options.expected,
    severity:
      value === undefined
        ? 'normal'
        : (options.getSeverity?.(value) ?? 'normal'),
    keywords: names.map((name) => keywords[name]),
  });
  /** Several values of a keyword. */
  const getList = (
    label: string,
    name: Name,
    indices: number[],
    format: (value: number) => string = String
  ): StatusRow => ({
    label,
    text: indices
      .map((index) => readValue(keywords[name], index))
      .map((value) => (value === undefined ? '?' : format(value)))
      .join(', '),
    severity: 'normal',
    keywords: [keywords[name]],
  });
  const withUnit = (decimals: number, unit: string) => (value: number) =>
    `${value.toFixed(decimals)}${unit}`;
  const celsius = withUnit(1, ' °C');

  const getCcd = (label: string, name: Name, nominalName: Name) => {
    const nominal = readValue(keywords[nominalName]);
    return getRow(label, readValue(keywords[name]), [name, nominalName], {
      format: celsius,
      expected: `${nominal?.toFixed(1) ?? '?'} ± ${TOLERANCE} °C`,
      getSeverity: near(nominal),
    });
  };

  const instrument = getInstrument(
    keywords['mcp.instrumentNum'],
    keywords['mcp.instrumentNumConsistent']
  );
  // From the weather station, since the sensors of the telescope are not reliable.
  const air = readValue(keywords['apo.airtemp']);
  const dewPoint = readValue(keywords['apo.dewpoint']);
  const wind = getWindNames(keywords);
  const disabled = [...positioners.values()]
    .filter(({ state }) => state === 'disabled')
    .map(({ id }) => id)
    .sort((a, b) => a - b);

  return [
    {
      title: 'Telescope',
      rows: [
        getList('Counterweights', 'mcp.cwPositions', [0, 1, 2, 3]),
        {
          label: 'Instrument',
          ...instrument,
          keywords: [keywords['mcp.instrumentNum']],
        },
        {
          label: 'Semaphore',
          text: getString(keywords['mcp.semaphoreOwner']) || '?',
          severity: 'normal',
          keywords: [keywords['mcp.semaphoreOwner']],
        },
        getRow('Focus', readValue(keywords['tcc.SecFocus']), ['tcc.SecFocus'], {
          format: withUnit(0, ' μm'),
        }),
        // Each coordinate is its position, velocity, and time.
        getList('Object offset', 'tcc.ObjArcOff', [0, 3], (value) =>
          withUnit(2, '″')(value * 3600)
        ),
      ],
    },
    {
      title: 'BOSS',
      rows: [
        getList('Collimator', 'boss.motorPosition', [0, 1, 2]),
        getRow(
          'Spectrograph',
          readValue(keywords['boss.sp1Temp']),
          ['boss.sp1Temp'],
          {
            format: celsius,
          }
        ),
        getCcd('Red CCD', 'boss.SP1R0CCDTempRead', 'boss.SP1R0CCDTempNom'),
        getCcd('Blue CCD', 'boss.SP1B2CCDTempRead', 'boss.SP1B2CCDTempNom'),
        getRow(
          'LN2 pressure',
          readValue(keywords['boss.SP1SecondaryDewarPress']),
          ['boss.SP1SecondaryDewarPress'],
          {
            format: withUnit(1, ' psi'),
            expected: `${LN2_PRESSURE} ± ${TOLERANCE} psi`,
            getSeverity: near(LN2_PRESSURE),
          }
        ),
      ],
    },
    {
      title: 'APOGEE',
      rows: [
        getRow(
          'Vacuum',
          readValue(keywords['apogee.vacuum']),
          ['apogee.vacuum'],
          {
            format: (value) => `${formatSignificant(value)} Torr`,
            expected: `< ${formatSignificant(VACUUM_LIMIT)} Torr`,
            getSeverity: above(VACUUM_LIMIT, VACUUM_LIMIT),
          }
        ),
        getRow(
          'LN2 level',
          readValue(keywords['apogee.ln2Level']),
          ['apogee.ln2Level'],
          {
            format: withUnit(0, ' %'),
            expected: '> 85 %',
            getSeverity: below(85, 70),
          }
        ),
      ],
    },
    {
      title: 'Weather',
      rows: [
        getRow(
          'Humidity',
          readValue(keywords['apo.humidity']),
          ['apo.humidity'],
          {
            format: withUnit(0, ' %'),
            expected: '< 75 %',
            getSeverity: WEATHER_SEVERITY.humidity,
          }
        ),
        getRow('Air temperature', air, ['apo.airtemp'], { format: celsius }),
        getRow('Dew point', dewPoint, ['apo.dewpoint'], { format: celsius }),
        getRow(
          'Difference',
          air === undefined || dewPoint === undefined
            ? undefined
            : air - dewPoint,
          ['apo.airtemp', 'apo.dewpoint'],
          {
            format: celsius,
            expected: '> 5 °C',
            getSeverity: WEATHER_SEVERITY.dewPoint,
          }
        ),
        getRow('Wind', readValue(keywords[wind.speed]), [wind.speed], {
          format: withUnit(0, ' mph'),
          expected: '< 30 mph',
          getSeverity: WEATHER_SEVERITY.wind,
        }),
        getRow(
          'Wind direction',
          readValue(keywords[wind.direction]),
          [wind.direction],
          {
            format: withUnit(0, '°'),
          }
        ),
        getRow(
          'Outside, TCC',
          readValue(keywords['tcc.AirTemp']),
          ['tcc.AirTemp'],
          {
            format: celsius,
          }
        ),
      ],
    },
    {
      title: 'FPS',
      rows: [
        {
          label: 'Disabled robots',
          text: !areReported(positioners)
            ? '?'
            : disabled.length === 0
              ? 'None'
              : `${disabled.length}: ${disabled.join(', ')}`,
          severity: 'normal',
          keywords: [keywords['jaeger.n_positioners']],
        },
      ],
    },
  ];
}

/** All the values as text, for example for the night log. */
export function formatStatus(groups: readonly StatusGroup[], date: Date) {
  const lines = groups.flatMap(({ title, rows }) => [
    '',
    title,
    ...rows.map(({ label, text, expected, severity }) => {
      const limit = expected ? ` (${expected})` : '';
      const mark = severity === 'normal' ? '' : ' !';
      return `  ${label}: ${text}${limit}${mark}`;
    }),
  ]);
  const time = date.toISOString().slice(0, 19).replace('T', ' ');
  return [`Status, ${time} UTC`, ...lines].join('\n');
}
