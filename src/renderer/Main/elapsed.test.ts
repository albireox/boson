/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: elapsed.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import { formatElapsedTime } from './elapsed';

it('formats the elapsed time', () => {
  const hour = 3600 * 1000;
  expect(formatElapsedTime(-5)).toBe('00:00:00');
  expect(formatElapsedTime(23 * hour + 61_500)).toBe('23:01:01');
  expect(formatElapsedTime(25 * hour)).toBe('1 day 01:00:00');
  expect(formatElapsedTime(48 * hour)).toBe('2 days 00:00:00');
});
