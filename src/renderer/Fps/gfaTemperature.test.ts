/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: gfaTemperature.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { DEFAULT_TEMPERATURE, getTemperatureCommand } from './gfaTemperature';

describe('temperature of the GFAs', () => {
  it('only changes the GFAs', () => {
    expect(getTemperatureCommand(DEFAULT_TEMPERATURE)).toBe(
      'fliswarm talk -c gfa temperature -10'
    );
    expect(getTemperatureCommand(' -12.5 ')).toBe(
      'fliswarm talk -c gfa temperature -12.5'
    );
  });

  it('checks the value', () => {
    for (const text of ['-55', '0', '45']) {
      expect(getTemperatureCommand(text)).toBeDefined();
    }
    for (const text of ['', ' ', '-', 'cold', '-10 5', '1e1', '-55.1', '46']) {
      expect(getTemperatureCommand(text)).toBeUndefined();
    }
  });
});
