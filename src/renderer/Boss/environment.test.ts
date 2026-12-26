/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: environment.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  ENVIRONMENT_KEYWORDS,
  getProblems,
  getProblemSeverity,
  getReadings,
} from './environment';

function getKeywords(values: Record<string, unknown[]>) {
  return Object.fromEntries(
    ENVIRONMENT_KEYWORDS.map((name) => [
      name,
      values[name] && {
        id: 1,
        date: 0,
        name,
        values: values[name],
        commander: null,
        code: 'i',
      },
    ])
  ) as Record<(typeof ENVIRONMENT_KEYWORDS)[number], Keyword | undefined>;
}

describe('BOSS environment', () => {
  it('marks the values that are out of range', () => {
    const readings = getReadings(
      getKeywords({
        'boss.SP1R0CCDTempRead': [-90],
        'boss.SP1B2CCDTempRead': [-100],
        'boss.SP1BlueIonPump': [-4.123],
        'boss.camCheck': ['SP1R0CCDTempRead', 'SP1BlueIonPump'],
      })
    );
    expect(readings[0].values).toMatchObject([
      { text: '-90.0', severity: 'error' },
      { text: '-100.0', severity: 'normal' },
    ]);
    expect(readings[3].values).toMatchObject([
      { text: '?', severity: 'normal' },
      { text: '-4.12', severity: 'warning' },
    ]);
  });

  it('knows if there are no problems', () => {
    const problems = (...values: unknown[]) =>
      getProblems(getKeywords({ 'boss.camCheck': values })['boss.camCheck']);
    expect(problems()).toEqual([]);
    expect(problems(null)).toEqual([]);
    expect(problems('SP1LN2Fill')).toEqual(['SP1LN2Fill']);
    expect(getProblems(undefined)).toBeUndefined();
  });

  it('has the severity of the alerts', () => {
    expect(getProblemSeverity('SP1SecondaryDewarPress')).toBe('error');
    expect(getProblemSeverity('SP1R0VDD1Read')).toBe('warning');
  });
});
