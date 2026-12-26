/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: version.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, test } from 'vite-plus/test';
import { isVersionAtLeast } from './version';

describe('isVersionAtLeast', () => {
  test.each(['2.1.0', '2.1', '2.1.0a1', '2.1.0.dev1', '2.10.0', '3.0.0'])(
    '%s is valid',
    (version) => expect(isVersionAtLeast(version, '2.1.0')).toBe(true)
  );

  test.each(['2.0.2a1', '2.0.99', '1.9.1', '2', '', 'unknown', undefined])(
    '%s is not valid',
    (version) => expect(isVersionAtLeast(version, '2.1.0')).toBe(false)
  );
});
