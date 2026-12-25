/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: settings.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import { parseSettings } from './settings';

it('reads the saved values', () => {
  const settings = { text: 'tcc status', cycles: '5', stopOnFailure: false };
  expect(parseSettings(JSON.stringify(settings))).toEqual(settings);
});

it('uses the default values if they are not valid', () => {
  const defaults = { text: '', cycles: '1', stopOnFailure: true };
  expect(parseSettings(null)).toEqual(defaults);
  expect(parseSettings('{')).toEqual(defaults);
  expect(parseSettings('3')).toEqual(defaults);
  expect(parseSettings('{"text": 1, "cycles": 2}')).toEqual(defaults);
});
