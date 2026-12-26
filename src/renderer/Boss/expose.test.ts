/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: expose.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { DEFAULT_EXPOSE, type ExposeOptions, parseExposure } from './expose';

const parse = (options: Partial<ExposeOptions>) =>
  parseExposure({ ...DEFAULT_EXPOSE, ...options });

describe('parseExposure', () => {
  it('reads the options', () => {
    expect(parse({ flavour: 'arc', time: ' 4.5 ', count: '2' })).toEqual({
      errors: {},
      exposure: { flavour: 'arc', time: 4.5, count: 2 },
    });
  });

  it('ignores the time of a bias', () => {
    for (const time of ['', '900', 'abc']) {
      expect(parse({ flavour: 'bias', time })).toEqual({
        errors: {},
        exposure: { flavour: 'bias', count: 1 },
      });
    }
  });

  it('needs a time, but it is not an error until it is written', () => {
    expect(parse({})).toEqual({ errors: {} });
  });

  it('rejects the values that are not valid', () => {
    for (const time of ['0', '-5', '1e3', '0.001', 'abc', '5 s', '100000']) {
      const { exposure, errors } = parse({ time });
      expect(exposure).toBeUndefined();
      expect(errors.time).toBeDefined();
    }
    for (const count of ['', '0', '-1', '1.5', '1000']) {
      const { exposure, errors } = parse({ time: '5', count });
      expect(exposure).toBeUndefined();
      expect(errors.count).toBeDefined();
    }
  });
});
