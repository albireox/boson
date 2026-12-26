/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: gangStatus.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import { getGang } from './gangStatus';

it('describes the gang connector', () => {
  expect(getGang({ values: [18] })).toEqual({
    text: 'FPS, FPI',
    severity: 'normal',
  });
  expect(getGang({ values: [17] }).severity).toBe('warning');
  expect(getGang({ values: [99] }).text).toBe('Unknown (99)');
  expect(getGang(undefined).text).toBe('Unknown');
});
