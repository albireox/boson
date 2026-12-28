/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: telemetry.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  type Severity,
  toNumber,
  toText,
  getWorstSeverity,
  toBoolean,
} from './values';

export const TELEMETRY_KEYWORDS = [
  'apogee.arrayPower',
  'apogee.vacuum',
  'apogee.vacuumAlarm',
  'apogee.vacuumThreshold',
  'apogee.vacuumAlt',
  'apogee.ln2Level',
  'apogee.ln2Alarm',
  'apogee.ln2Threshold',
  'apogee.tempNames',
  'apogee.temps',
  'apogee.tempAlarms',
  'apogee.tempThresholds',
] as const;

type Name = (typeof TELEMETRY_KEYWORDS)[number];

export interface TelemetryRow {
  sensor: string;
  current: string;
  threshold: string;
  units: string;
  severity: Severity;
  /** The keywords that must be current for the row to be. */
  keywords: Name[];
}

export function formatSignificant(value: unknown) {
  const number = toNumber(value);
  if (number === null) return '?';
  if (number === 0) return '0.0';

  const exponent = Math.floor(Math.log10(Math.abs(number)));
  if (exponent < -4 || exponent >= 2) {
    return number.toExponential(1).replace(/e([+-])(\d)$/, 'e$10$2');
  }
  return number.toFixed(Math.max(0, 1 - exponent));
}

function format(value: unknown, decimals: number) {
  return toNumber(value)?.toFixed(decimals) ?? '?';
}

export function getTelemetry(
  values: Partial<Record<Name, readonly unknown[]>>
) {
  const first = (name: Name) => values[name]?.[0];
  const all = (name: Name) => values[name] ?? [];

  // With Tron these are numbers or text.
  const power = toBoolean(first('apogee.arrayPower'));
  const vacuumAlarm = toBoolean(first('apogee.vacuumAlarm'));
  const ln2Alarm = toBoolean(first('apogee.ln2Alarm'));

  const rows: TelemetryRow[] = [
    {
      sensor: 'Vacuum',
      current: formatSignificant(first('apogee.vacuum')),
      threshold: formatSignificant(first('apogee.vacuumThreshold')),
      units: 'Torr',
      severity: vacuumAlarm ? 'error' : 'normal',
      keywords: [
        'apogee.vacuum',
        'apogee.vacuumAlarm',
        'apogee.vacuumThreshold',
      ],
    },
    {
      sensor: 'Alt vacuum',
      current: formatSignificant(first('apogee.vacuumAlt')),
      threshold: '-',
      units: 'Torr',
      severity: 'normal',
      keywords: ['apogee.vacuumAlt'],
    },
    {
      sensor: 'LN2',
      current: format(first('apogee.ln2Level'), 0),
      threshold: format(first('apogee.ln2Threshold'), 0),
      units: '%',
      severity: ln2Alarm ? 'error' : 'normal',
      keywords: ['apogee.ln2Level', 'apogee.ln2Alarm', 'apogee.ln2Threshold'],
    },
    {
      sensor: 'Array power',
      current: power === null ? 'Unknown' : power ? 'On' : 'Off',
      threshold: '-',
      units: '',
      severity: power === false ? 'warning' : 'normal',
      keywords: ['apogee.arrayPower'],
    },
  ];

  const names = all('apogee.tempNames');
  const temps = all('apogee.temps');
  const alarms = all('apogee.tempAlarms');
  const thresholds = all('apogee.tempThresholds');
  const consistent = [temps, alarms, thresholds].every(
    (list) => list.length === names.length
  );

  if (consistent) {
    names.forEach((name, index) => {
      rows.push({
        sensor: toText(name, '?'),
        current: format(temps[index], 1),
        threshold: format(thresholds[index], 1),
        units: 'K',
        severity:
          temps[index] != null && toBoolean(alarms[index]) ? 'error' : 'normal',
        keywords: [
          'apogee.tempNames',
          'apogee.temps',
          'apogee.tempAlarms',
          'apogee.tempThresholds',
        ],
      });
    });
  }

  const severity = getWorstSeverity(
    ...rows.map((row) => row.severity),
    consistent ? 'normal' : 'warning'
  );
  // Without the alarms we cannot say that everything is fine. The array power only needs to
  // be received, since `?` is its normal value (`TelemetryWdgSet.py`, in STUI).
  const known =
    names.length > 0 &&
    all('apogee.arrayPower').length > 0 &&
    vacuumAlarm !== null &&
    ln2Alarm !== null;
  const summary =
    severity === 'error'
      ? 'Bad'
      : severity === 'warning'
        ? 'Warning'
        : known
          ? 'OK'
          : 'Unknown';

  return { rows, severity, summary, consistent };
}
