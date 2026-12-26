/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: port.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import { parsePort } from './port';

it('parses ports', () => {
  expect(parsePort(' 5672 ')).toBe(5672);
  for (const invalid of ['', '0', '65536', '-1', '1.5', '1e3', 'amqp']) {
    expect(parsePort(invalid)).toBeNull();
  }
});
