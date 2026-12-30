/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-30
 *  @Filename: names.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { parseName } from './names';

describe('parseName', () => {
  it('returns the name without spaces around it', () => {
    expect(parseName(' Night log ', 'Log 1')).toBe('Night log');
  });

  it('uses the default name if it is empty or the same', () => {
    expect(parseName('', 'Log 1')).toBeNull();
    expect(parseName('  ', 'Log 1')).toBeNull();
    expect(parseName('Log 1 ', 'Log 1')).toBeNull();
  });
});
