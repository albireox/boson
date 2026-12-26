/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: messages.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { formatReceived } from './messages';

describe('formatReceived', () => {
  const date = Date.UTC(2026, 11, 26, 23, 4, 5, 678);

  it('shows the date only if it is not today', () => {
    expect(formatReceived({ date }, date + 60_000)).toBe('23:04:05 UTC');
    expect(formatReceived({ date }, date + 3_600_000)).toBe(
      '2026-12-26 23:04:05 UTC'
    );
  });

  it('does not show the time of a copy', () => {
    expect(formatReceived({ date, isCopy: true }, date)).toBeNull();
    expect(formatReceived(undefined, date)).toBeNull();
  });
});
