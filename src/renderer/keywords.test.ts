/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: keywords.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { getTCCKeyword } from './keywords';

describe('keywords of the TCC', () => {
  it('uses the names of lcotcc at LCO', () => {
    expect(getTCCKeyword('tcc.AxePos', 'LCO')).toBe('lcotcc.axePos');
    expect(getTCCKeyword('tcc.SecDesOrient', 'LCO')).toBe(
      'lcotcc.secDesOrient'
    );
    expect(getTCCKeyword('tcc.TCCPos', 'LCO')).toBe('lcotcc.tccPos');
  });

  it('does not change other names', () => {
    expect(getTCCKeyword('tcc.AxePos', 'APO')).toBe('tcc.AxePos');
    expect(getTCCKeyword('lcotcc.tccHA', 'LCO')).toBe('lcotcc.tccHA');
    expect(getTCCKeyword('fliswarm.filename_bundle', 'LCO')).toBe(
      'fliswarm.filename_bundle'
    );
  });
});
