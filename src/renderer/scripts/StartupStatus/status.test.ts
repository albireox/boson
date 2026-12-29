/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: status.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { getPositioners } from 'renderer/Fps/positioners';
import { formatStatus, getStatus, STATUS_KEYWORDS } from './status';

type Name = (typeof STATUS_KEYWORDS)[number];

const keyword = (name: string, values: unknown[]): Keyword => ({
  id: 1,
  date: 1000,
  name,
  values,
  commander: null,
  code: 'i',
});

const get = (
  values: Partial<Record<Name, unknown[]>> = {},
  statuses: unknown[][] = []
) =>
  getStatus(
    Object.fromEntries(
      STATUS_KEYWORDS.map((name) => [
        name,
        values[name] && keyword(name, values[name]),
      ])
    ) as Record<Name, Keyword | undefined>,
    getPositioners({
      statuses: statuses.map((status) =>
        keyword('jaeger.positioner_status', status)
      ),
      disabled: [],
    })
  );

const getRow = (label: string, ...args: Parameters<typeof get>) =>
  get(...args)
    .flatMap(({ rows }) => rows)
    .find((row) => row.label === label);

describe('getStatus', () => {
  it('shows what is not known', () => {
    const rows = get().flatMap(({ rows: items }) => items);
    expect(rows.every(({ severity }) => severity === 'normal')).toBe(true);
    expect(getRow('Counterweights')?.text).toBe('?, ?, ?, ?');
    expect(getRow('Humidity')?.text).toBe('?');
    expect(getRow('Disabled robots')?.text).toBe('?');
    // The value of the actor if there is no data.
    expect(getRow('Wind', { 'apo.winds25m': [-999] })?.text).toBe('?');
  });

  it('uses the wind at the site if it is not known at the telescope', () => {
    const site = { 'apo.winds': [32], 'apo.windd': [90] };
    const unknown = { 'apo.winds25m': [-999], 'apo.windd25m': [-999] };
    expect(getRow('Wind', { ...site, ...unknown })).toMatchObject({
      text: '32 mph',
      severity: 'warning',
    });
    expect(getRow('Wind direction', { ...site, ...unknown })?.text).toBe('90°');

    const known = { 'apo.winds25m': [10], 'apo.windd25m': [180] };
    expect(getRow('Wind', { ...site, ...known })?.text).toBe('10 mph');
    expect(getRow('Wind direction', { ...site, ...known })?.text).toBe('180°');
  });

  it.each<[string, Name, number, string]>([
    ['Humidity', 'apo.humidity', 75, 'normal'],
    ['Humidity', 'apo.humidity', 80, 'warning'],
    ['Humidity', 'apo.humidity', 86, 'error'],
    ['Wind', 'apo.winds25m', 20, 'normal'],
    ['Wind', 'apo.winds25m', 31, 'warning'],
    ['Wind', 'apo.winds25m', 36, 'error'],
    ['LN2 level', 'apogee.ln2Level', 85, 'normal'],
    ['LN2 level', 'apogee.ln2Level', 80, 'warning'],
    ['LN2 level', 'apogee.ln2Level', 70, 'error'],
    ['Vacuum', 'apogee.vacuum', 1e-6, 'normal'],
    ['Vacuum', 'apogee.vacuum', 2e-6, 'error'],
    ['LN2 pressure', 'boss.SP1SecondaryDewarPress', 14, 'normal'],
    ['LN2 pressure', 'boss.SP1SecondaryDewarPress', 4, 'error'],
  ])('checks the limits of %s (%s = %d)', (label, name, value, severity) => {
    expect(getRow(label, { [name]: [value] })?.severity).toBe(severity);
  });

  it('compares the CCDs with their nominal temperature', () => {
    const values = { 'boss.SP1R0CCDTempRead': [-110] };
    expect(getRow('Red CCD', values)).toMatchObject({
      severity: 'normal',
      expected: '? ± 5 °C',
    });
    expect(
      getRow('Red CCD', { ...values, 'boss.SP1R0CCDTempNom': [-120] })
    ).toMatchObject({ severity: 'error', expected: '-120.0 ± 5 °C' });
  });

  it('compares the temperature with the dew point', () => {
    const getDifference = (dewPoint: number) =>
      getRow('Difference', {
        'apo.airtemp': [10],
        'apo.dewpoint': [dewPoint],
      });
    expect(getDifference(4)).toMatchObject({
      text: '6.0 °C',
      severity: 'normal',
    });
    expect(getDifference(6)?.severity).toBe('warning');
    expect(getDifference(8)?.severity).toBe('error');
  });

  it('shows the offset in arcseconds', () => {
    const values = { 'tcc.ObjArcOff': [0.001, 0, 1, -0.002, 0, 1] };
    expect(getRow('Object offset', values)?.text).toBe('3.60″, -7.20″');
  });

  it('lists the disabled robots', () => {
    const robot = (id: number, disabled: boolean) => [
      id,
      0,
      180,
      '0x1',
      true,
      disabled,
      false,
      false,
      '04.01.21',
      1,
      1,
      0,
    ];
    const getText = (...robots: unknown[][]) =>
      getRow('Disabled robots', {}, robots)?.text;
    expect(getText(robot(20, true), robot(3, true), robot(4, false))).toBe(
      '2: 3, 20'
    );
    expect(getText(robot(4, false))).toBe('None');
  });
});

describe('formatStatus', () => {
  it('writes the values as text', () => {
    const text = formatStatus(
      get({ 'apo.humidity': [90] }),
      new Date('2026-12-26T01:02:03Z')
    );
    expect(text).toMatch(/^Status, 2026-12-26 01:02:03 UTC\n\nTelescope\n/);
    expect(text).toContain('\n  Humidity: 90 % (< 75 %) !\n');
  });
});
