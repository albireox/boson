/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: status.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// What `apo` sends: the weather, the enclosure, the dust, and the monitors of the sky.
// See `actor.py` and `tpm.py` in apoActor, and `apo.py` in actorkeys.

import type { Keyword } from 'renderer/api';
import type { Severity } from 'renderer/components';
import { getNumber, getString } from 'renderer/keywords';
import {
  readValue,
  WEATHER_SEVERITY,
} from 'renderer/scripts/StartupStatus/status';

export const WEATHER_KEYWORDS = [
  'apo.airTempPT',
  'apo.airtemp',
  'apo.dewpoint',
  'apo.dimmflux1',
  'apo.dimmflux2',
  'apo.dpErr',
  'apo.dpTempPT',
  'apo.dusta',
  'apo.dustb',
  'apo.dustc',
  'apo.dustd',
  'apo.encl25m',
  'apo.gustd',
  'apo.gusts',
  'apo.humidPT',
  'apo.humidity',
  'apo.irscmean',
  'apo.irscsd',
  'apo.pressure',
  'apo.truss25m',
  'apo.windd',
  'apo.windd25m',
  'apo.winds',
  'apo.winds25m',
] as const;

type Name = (typeof WEATHER_KEYWORDS)[number];
/** Those that have not been received are `undefined`. */
type Keywords = Partial<Record<Name, Keyword | undefined>>;

/** It also makes the actor send the weather to the TCC, as it does every minute. */
export const UPDATE_COMMAND = 'apo status';

/**
 * The actor sends everything every minute, or nothing if it cannot get the weather, so
 * without new values for this time, in milliseconds, they are not reliable.
 */
const MAX_AGE = 5 * 60_000;

export interface Reading {
  text: string;
  severity: Severity;
  /** Those needed to calculate it. */
  keywords: (Keyword | undefined)[];
}

export interface WeatherRow {
  label: string;
  /** At the telescope, and `null` if it is not measured there. */
  telescope: Reading | null;
  /** From the weather station. */
  site: Reading | null;
}

/** Whether the actor is still sending the values. */
export function isRecent(keyword: Keyword | undefined, now: number) {
  return (
    keyword !== undefined &&
    now - (keyword.confirmedAt ?? keyword.date) <= MAX_AGE
  );
}

/** When the actor sent the last values. It is not known if they are copies. */
export function getLastUpdate(keywords: Keywords) {
  const dates = Object.values(keywords)
    .filter((keyword) => keyword !== undefined && !keyword.isCopy)
    .map((keyword) => keyword.date);
  return dates.length > 0 ? Math.max(...dates) : undefined;
}

/**
 * Whether the enclosure is open, or `undefined` if it is not known. Until the actor
 * receives the data of the TPM it says that it is closed, without the rest of the values.
 */
export function isEnclosureOpen(keywords: Keywords) {
  const value = getNumber(keywords['apo.encl25m']);
  if (value === undefined || value < 0) return undefined;
  if (value === 0 && readValue(keywords['apo.airTempPT']) === undefined)
    return undefined;
  return value > 0;
}

export function getReading(
  keywords: Keywords,
  name: Name,
  decimals: number,
  unit = '',
  getSeverity?: (value: number) => Severity
): Reading {
  const value = readValue(keywords[name]);
  return {
    text: value === undefined ? '?' : `${value.toFixed(decimals)}${unit}`,
    severity:
      value === undefined ? 'normal' : (getSeverity?.(value) ?? 'normal'),
    keywords: [keywords[name]],
  };
}

/**
 * The temperature and humidity at the telescope do not have limits, since its sensors are
 * not reliable. The main window and the startup status use those of the site.
 */
export function getWeather(keywords: Keywords): WeatherRow[] {
  const celsius = (name: Name, decimals = 1) =>
    getReading(keywords, name, decimals, ' °C');

  /** How far the temperature is from the dew point. */
  const difference = (
    airName: Name,
    dewPointName: Name,
    getSeverity?: (value: number) => Severity
  ): Reading => {
    const air = readValue(keywords[airName]);
    const dewPoint = readValue(keywords[dewPointName]);
    const value =
      air === undefined || dewPoint === undefined ? undefined : air - dewPoint;
    return {
      text: value === undefined ? '?' : `${value.toFixed(1)} °C`,
      severity:
        value === undefined ? 'normal' : (getSeverity?.(value) ?? 'normal'),
      keywords: [keywords[airName], keywords[dewPointName]],
    };
  };

  const wind = (
    speedName: Name,
    directionName: Name,
    getSeverity?: (value: number) => Severity
  ): Reading => {
    const speed = getReading(keywords, speedName, 0, ' mph', getSeverity);
    const direction = readValue(keywords[directionName]);
    const angle =
      direction === undefined ? '?' : `${Math.round(direction) % 360}°`;
    return {
      ...speed,
      text: speed.text === '?' ? '?' : `${speed.text}, ${angle}`,
      keywords: [...speed.keywords, keywords[directionName]],
    };
  };

  const isOpen = isEnclosureOpen(keywords);
  const sensor = getString(keywords['apo.dpErr']);

  return [
    {
      label: 'Enclosure',
      telescope: {
        text: isOpen === undefined ? 'Unknown' : isOpen ? 'Open' : 'Closed',
        severity: 'normal',
        keywords: [keywords['apo.encl25m']],
      },
      site: null,
    },
    {
      label: 'Air temperature',
      telescope: celsius('apo.airTempPT'),
      site: celsius('apo.airtemp'),
    },
    {
      label: 'Dew point',
      telescope: celsius('apo.dpTempPT'),
      site: celsius('apo.dewpoint'),
    },
    {
      label: 'Difference',
      telescope: difference('apo.airTempPT', 'apo.dpTempPT'),
      site: difference(
        'apo.airtemp',
        'apo.dewpoint',
        WEATHER_SEVERITY.dewPoint
      ),
    },
    {
      label: 'Humidity',
      telescope: getReading(keywords, 'apo.humidPT', 0, ' %'),
      site: getReading(
        keywords,
        'apo.humidity',
        0,
        ' %',
        WEATHER_SEVERITY.humidity
      ),
    },
    {
      label: 'Wind',
      telescope: wind('apo.winds25m', 'apo.windd25m', WEATHER_SEVERITY.wind),
      site: wind('apo.winds', 'apo.windd', WEATHER_SEVERITY.wind),
    },
    // The limits are for the average.
    {
      label: 'Gusts',
      telescope: null,
      site: wind('apo.gusts', 'apo.gustd'),
    },
    {
      label: 'Truss temperature',
      telescope: celsius('apo.truss25m', 2),
      site: null,
    },
    {
      label: 'Pressure',
      telescope: null,
      site: getReading(keywords, 'apo.pressure', 3, ' inHg'),
    },
    {
      // As sent by the weather station, since its values are not documented.
      label: 'Dew point sensor',
      telescope: null,
      site: {
        text: !sensor || Number(sensor) === -999 ? '?' : sensor,
        severity: 'normal',
        keywords: [keywords['apo.dpErr']],
      },
    },
  ];
}
