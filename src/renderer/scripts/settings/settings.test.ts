/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: settings.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, test } from 'vite-plus/test';
import { getSetting, readSettings, type Settings } from './settings';

const DEFINITIONS = {
  beep: { type: 'boolean', label: 'Beep', default: true },
  times: {
    type: 'number',
    label: 'Times',
    default: 2,
    min: -1,
    max: 5,
    integer: true,
  },
  name: { type: 'text', label: 'Name', default: 'a' },
  camera: {
    type: 'choice',
    label: 'Camera',
    default: 'r',
    options: [
      { value: 'r', label: 'Red' },
      { value: 'b', label: 'Blue' },
    ],
  },
} as const satisfies Settings;

const DEFAULTS = { beep: true, times: 2, name: 'a', camera: 'r' };

test('uses the default values if there are no others', () => {
  for (const saved of [undefined, null, 1, 'beep', [], {}]) {
    expect(readSettings(DEFINITIONS, saved)).toEqual(DEFAULTS);
  }
});

test('reads the values of the user', () => {
  const saved = { beep: false, times: -1, name: '', camera: 'b' };
  expect(readSettings(DEFINITIONS, saved)).toEqual(saved);
  expect(readSettings(DEFINITIONS, { beep: false, old: 1 })).toEqual({
    ...DEFAULTS,
    beep: false,
  });
});

test('ignores the values that are not valid', () => {
  for (const saved of [
    { beep: 'false', times: '3', name: 1, camera: 'z' },
    { beep: null, times: 6, name: null, camera: null },
    { times: 1.5 },
    { times: NaN },
    { times: -2 },
  ]) {
    expect(readSettings(DEFINITIONS, saved)).toEqual(DEFAULTS);
  }
});

test('a script can only read its settings', () => {
  const values = readSettings(DEFINITIONS, undefined);
  expect(getSetting<number>(values, 'times')).toBe(2);
  for (const name of ['other', 'toString']) {
    expect(() => getSetting(values, name)).toThrow('is not in the settings');
  }
});
