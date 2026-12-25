/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: isCurrent.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import isCurrent from './isCurrent';

const keyword: Keyword = {
  id: 1,
  date: 10,
  name: 'hal.stages',
  values: [1],
  commander: null,
  code: 'i',
};

it('needs a value received since the connection', () => {
  expect(isCurrent(keyword, 10)).toBe(true);
  expect(isCurrent(keyword, 20)).toBe(false);
  expect(isCurrent(keyword, null)).toBe(false);
  expect(isCurrent(undefined, 10)).toBe(false);
});

it('accepts the old values that the server confirms', () => {
  expect(isCurrent({ ...keyword, confirmedAt: 21 }, 20)).toBe(true);
  expect(isCurrent({ ...keyword, confirmedAt: 21 }, 30)).toBe(false);
});
