/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: status.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { describe, expect, it } from 'vite-plus/test';
import {
  getLastUpdate,
  getReading,
  getVolumes,
  getWeather,
  isEnclosureOpen,
  isRecent,
} from './status';

const toKeyword = (
  name: string,
  values: unknown[],
  other: Partial<Keyword> = {}
) => ({ id: 1, date: 0, name, values, code: 'i', ...other }) as Keyword;

const toKeywords = (values: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(values).map(([name, value]) => [
      `apo.${name}`,
      toKeyword(`apo.${name}`, [value]),
    ])
  );

const getRow = (values: Record<string, unknown>, label: string) =>
  getWeather(toKeywords(values)).find((row) => row.label === label);

describe('isRecent', () => {
  it('is false when the actor stops sending the values', () => {
    const keyword = toKeyword('apo.winds', [1], { date: 1000 });
    expect(isRecent(keyword, 61_000)).toBe(true);
    expect(isRecent(keyword, 302_000)).toBe(false);
    expect(isRecent({ ...keyword, confirmedAt: 60_000 }, 302_000)).toBe(true);
    expect(isRecent(undefined, 0)).toBe(false);
  });
});

describe('getLastUpdate', () => {
  it('ignores the copies', () => {
    const winds = toKeyword('apo.winds', [1], { date: 1000 });
    const gusts = toKeyword('apo.gusts', [1], { date: 9000, isCopy: true });
    expect(getLastUpdate({ 'apo.winds': winds, 'apo.gusts': gusts })).toBe(
      1000
    );
    expect(getLastUpdate({ 'apo.gusts': gusts })).toBeUndefined();
    expect(getLastUpdate({ 'apo.winds': undefined })).toBeUndefined();
    expect(getLastUpdate({})).toBeUndefined();
  });
});

describe('isEnclosureOpen', () => {
  it('needs the data of the TPM to know that it is closed', () => {
    const isOpen = (encl25m: number, airTempPT: number) =>
      isEnclosureOpen(toKeywords({ encl25m, airTempPT }));
    expect(isOpen(1, 10)).toBe(true);
    expect(isOpen(0, 10)).toBe(false);
    expect(isOpen(0, -999)).toBeUndefined();
    expect(isOpen(-1, 10)).toBeUndefined();
    expect(isEnclosureOpen({})).toBeUndefined();
  });
});

describe('getReading', () => {
  it('does not show the values that the actor does not know', () => {
    expect(getReading(toKeywords({ dusta: 1234 }), 'apo.dusta', 0).text).toBe(
      '1234'
    );
    expect(getReading(toKeywords({ dusta: -999 }), 'apo.dusta', 0).text).toBe(
      '?'
    );
    expect(getReading({}, 'apo.dusta', 0).text).toBe('?');
  });
});

describe('getWeather', () => {
  it('compares the telescope and the site', () => {
    const values = { airTempPT: 8, dpTempPT: 4, airtemp: 9, dewpoint: 5 };
    expect(getRow(values, 'Difference')).toMatchObject({
      telescope: { text: '4.0 °C', severity: 'normal' },
      site: { text: '4.0 °C', severity: 'warning' },
    });
    expect(getRow({ airTempPT: 8 }, 'Difference')?.telescope?.text).toBe('?');
  });

  it('only has limits for the humidity at the site', () => {
    expect(getRow({ humidPT: 80, humidity: 90 }, 'Humidity')).toMatchObject({
      telescope: { text: '80 %', severity: 'normal' },
      site: { text: '90 %', severity: 'error' },
    });
  });

  it('has the speed and direction of the wind', () => {
    const values = { winds: 36, windd: 270, winds25m: -999, windd25m: -999 };
    expect(getRow(values, 'Wind')).toMatchObject({
      telescope: { text: '?', severity: 'normal' },
      site: { text: '36 mph, 270°', severity: 'error' },
    });
    expect(getRow({ winds: 3, windd: 359.9 }, 'Wind')?.site?.text).toBe(
      '3 mph, 0°'
    );
    expect(getRow({ winds: 3 }, 'Wind')?.site?.text).toBe('3 mph, ?');
    expect(getRow({ gusts: 40, gustd: 10 }, 'Gusts')).toMatchObject({
      telescope: null,
      site: { text: '40 mph, 10°', severity: 'normal' },
    });
  });

  it('has the state of the sensor as it is sent', () => {
    const getSensor = (value: unknown) =>
      getRow({ dpErr: value }, 'Dew point sensor')?.site?.text;
    expect(getSensor('OK')).toBe('OK');
    expect(getSensor(0)).toBe('0');
    expect(getSensor(-999)).toBe('?');
    expect(getSensor('-999.0')).toBe('?');
    expect(getSensor(undefined)).toBe('?');
  });

  it('does not know anything without keywords', () => {
    const texts = getWeather({}).flatMap(({ telescope, site }) =>
      [telescope, site].filter((item) => item !== null).map(({ text }) => text)
    );
    expect(new Set(texts)).toEqual(new Set(['Unknown', '?']));
  });
});

describe('getVolumes', () => {
  const toVolume = (...values: unknown[]) => toKeyword('apo.diskspace', values);

  it('has the last values of each volume', () => {
    const volumes = getVolumes([
      toVolume('sdss5-hub', '/home', 100, 50),
      toVolume('sdss5-hub', '/data', 1000, 500),
      toVolume('sdss5-hub', '/home', 100, 9),
    ]);
    expect(volumes).toMatchObject([
      { name: 'sdss5-hub:/data', freePercentage: 50, severity: 'normal' },
      { name: 'sdss5-hub:/home', free: 9, severity: 'warning' },
    ]);
  });

  it('accepts incomplete values', () => {
    expect(getVolumes([toVolume(), toVolume('sdss5-hub')])).toEqual([]);
    expect(
      getVolumes([toVolume('h', '/a', 0, 0), toVolume('h', '/b', 10)])
    ).toMatchObject([
      { freePercentage: undefined, severity: 'normal' },
      { free: undefined, severity: 'normal' },
    ]);
  });
});
