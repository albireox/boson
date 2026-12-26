/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ieb.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getBoolean, getNumber } from 'renderer/keywords';
import { getLimitTone, type Tone } from 'renderer/components/tones';
import { formatTime } from './format';

export type Keywords = Record<string, Keyword | undefined>;

interface SensorLayout {
  label: string;
  /** Its name in the IEB, and what it measures. */
  name: string;
  description: string;
  keyword: string;
  index: number;
  unit: string;
  getTone?: (value: number) => Tone;
  /**
   * The alerts of jaeger that check it. They are updated every minute, but the values only
   * when someone asks for them, so an alert can be active with a normal value.
   */
  alerts?: string[];
}

// The names, the units, and the descriptions are those in `etc/ieb_APO.yaml` in jaeger,
// and the indices those in `etc/schema.json`. The limits are those of the alerts, in
// `etc/jaeger_APO.yml`. All of them are the same at LCO.
export const SENSORS: SensorLayout[] = [
  {
    label: 'Outside air',
    name: 'T1',
    description: 'Ambient outside air temperature',
    keyword: 'jaeger.temperature',
    index: 0,
    unit: '°C',
  },
  {
    label: 'Outside humidity',
    name: 'RH1',
    description: 'Ambient outside air humidity',
    keyword: 'jaeger.humidity',
    index: 0,
    unit: '%',
  },
  {
    label: 'Air above wok',
    name: 'T3',
    description: 'FPS inside air temperature above wok',
    keyword: 'jaeger.temperature',
    index: 1,
    unit: '°C',
  },
  {
    label: 'Humidity above wok',
    name: 'RH3',
    description: 'FPS inside air humidity above wok',
    keyword: 'jaeger.humidity',
    index: 1,
    unit: '%',
    // jaeger warns if the temperature is less than 3 degrees over the dew point, which it
    // calculates as T - (100 - RH) / 5. That only depends on the humidity.
    getTone: (value) => (value > 85 ? 'warning' : 'success'),
    alerts: ['jaeger.alert_dew_point'],
  },
  {
    label: 'Wok',
    name: 'RTD2',
    description: 'Wok center (metal) temperature',
    keyword: 'jaeger.temperature',
    index: 3,
    unit: '°C',
  },
  {
    label: 'Air below wok',
    name: 'RTD8',
    description: 'FPS octagon air below wok, center',
    keyword: 'jaeger.temperature',
    index: 8,
    unit: '°C',
    getTone: (value) => getLimitTone(value, { warning: 40, error: 45 }),
    alerts: [
      'jaeger.alert_robot_temp_critical',
      'jaeger.alert_robot_temp_warning',
    ],
  },
  {
    label: 'IEB',
    name: 'RTD1',
    description: 'IEB inside air temperature',
    keyword: 'jaeger.temperature',
    index: 2,
    unit: '°C',
    getTone: (value) => getLimitTone(value, { warning: 35, error: 40 }),
    alerts: ['jaeger.alert_ieb_temp_critical', 'jaeger.alert_ieb_temp_warning'],
  },
  {
    label: 'Coolant supply',
    name: 'RTD10',
    description: 'FPS supply manifold coolant temperature',
    keyword: 'jaeger.temperature',
    index: 10,
    unit: '°C',
  },
  {
    label: 'Coolant return',
    name: 'RTD11',
    description: 'FPS return manifold coolant temperature',
    keyword: 'jaeger.temperature',
    index: 11,
    unit: '°C',
  },
  {
    label: 'FPS flow',
    name: 'FLOW1',
    description: 'FPS cold plate cooling loop flow rate',
    keyword: 'jaeger.flow',
    index: 0,
    unit: 'l/min',
    getTone: (value) => (value < 0.1 ? 'error' : 'success'),
    alerts: ['jaeger.alert_fps_flow'],
  },
  {
    label: 'GFA flow',
    name: 'FLOW2',
    description: 'GFA camera cooling loop flow rate',
    keyword: 'jaeger.flow',
    index: 1,
    unit: 'l/min',
  },
  {
    label: 'Supply pressure',
    name: 'PRESSURE1',
    description: 'Glycol supply pressure',
    keyword: 'jaeger.pressure',
    index: 0,
    unit: 'psi',
  },
  {
    label: 'Return pressure',
    name: 'PRESSURE2',
    description: 'Glycol return pressure',
    keyword: 'jaeger.pressure',
    index: 1,
    unit: 'psi',
  },
];

export interface Sensor extends SensorLayout {
  value?: number;
  tone: Tone;
}

export function getSensors(keywords: Keywords): Sensor[] {
  return SENSORS.map((sensor) => {
    const value = getNumber(keywords[sensor.keyword], sensor.index);
    const getTone = (): Tone => {
      if (value === undefined) return 'unknown';
      const tones = [
        sensor.getTone?.(value) ?? 'success',
        getAlertTone(keywords, sensor.alerts ?? []),
      ];
      return tones.includes('error')
        ? 'error'
        : (tones.find((tone) => tone === 'warning') ?? 'success');
    };
    return { ...sensor, value, tone: getTone() };
  });
}

/** When the values of the sensors were sent, or why it is not known. */
export function getSensorsNote(
  keyword: Keyword | undefined,
  isCurrent: boolean
) {
  if (!keyword) return undefined;
  if (!isCurrent) return 'Not current';
  // The hub sends the last values that it has, but not when it received them.
  return keyword.isCopy ? 'Time unknown' : formatTime(keyword.date);
}

/** What has power, for each sextant. */
export const RELAYS = [
  { keyword: 'jaeger.power_sextant', label: 'Robots', name: 'PS' },
  { keyword: 'jaeger.power_can', label: 'CAN', name: 'CM' },
  { keyword: 'jaeger.power_gfa', label: 'GFA', name: 'GFA' },
  { keyword: 'jaeger.power_nuc', label: 'NUC', name: 'NUC' },
] as const;

export function getPowerTone(keyword: Keyword | undefined, sextant: number) {
  const power = getBoolean(keyword, sextant - 1);
  if (power === undefined) return 'unknown';
  return power ? 'success' : 'off';
}

/** The alerts of jaeger. See `alerts.py`. */
const ALERTS: Record<string, { label: string; tone: 'error' | 'warning' }> = {
  'jaeger.alert_robot_temp_critical': {
    label: 'Robots too hot',
    tone: 'error',
  },
  'jaeger.alert_ieb_temp_critical': { label: 'IEB too hot', tone: 'error' },
  'jaeger.alert_gfa_temp_critical': { label: 'GFA too hot', tone: 'error' },
  'jaeger.alert_fps_flow': { label: 'Low FPS flow', tone: 'error' },
  'jaeger.alert_chiller_fault': { label: 'Chiller fault', tone: 'error' },
  'jaeger.alert_robot_temp_warning': { label: 'Robots hot', tone: 'warning' },
  'jaeger.alert_ieb_temp_warning': { label: 'IEB hot', tone: 'warning' },
  'jaeger.alert_gfa_temp_warning': { label: 'GFA hot', tone: 'warning' },
  'jaeger.alert_dew_point': { label: 'Close to dew point', tone: 'warning' },
  'jaeger.alert_chiller_dew_point': {
    label: 'Coolant close to dew point',
    tone: 'warning',
  },
  'jaeger.alert_fluid_temperature': {
    label: 'Coolant temperature',
    tone: 'warning',
  },
};

function isAlertActive(keywords: Keywords, name: string) {
  return (getNumber(keywords[name]) ?? 0) > 0;
}

/** The tone of the most important of some alerts, if any is active. */
export function getAlertTone(keywords: Keywords, names: readonly string[]) {
  const tones = names
    .filter((name) => isAlertActive(keywords, name))
    .map((name) => ALERTS[name].tone);
  return tones.includes('error') ? 'error' : tones.at(0);
}

/** The alerts that are active, with the most important first. */
export function getActiveAlerts(keywords: Keywords) {
  return (
    Object.entries(ALERTS)
      .filter(([name]) => isAlertActive(keywords, name))
      // jaeger does not clear the warning when the temperature becomes critical.
      .filter(([name]) => {
        const critical = name.replace(/_warning$/, '_critical');
        return critical === name || !isAlertActive(keywords, critical);
      })
      .map(([, alert]) => alert)
  );
}

/** All the keywords of jaeger with the values of the IEB, the chiller, and the alerts. */
export const IEB_KEYWORDS = [
  'jaeger.temperature',
  'jaeger.humidity',
  'jaeger.flow',
  'jaeger.pressure',
  'jaeger.voltage',
  'jaeger.power_sync',
  'jaeger.chiller_temperature_value',
  'jaeger.chiller_temperature_setpoint',
  'jaeger.chiller_flow_value',
  'jaeger.chiller_flow_setpoint',
  ...RELAYS.map(({ keyword }) => keyword),
  ...Object.keys(ALERTS),
];
