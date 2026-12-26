/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: stages.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  getStagesResult,
  getSteps,
  getNextSelection,
  getRunningStages,
  syncSelection,
  toggleStage,
} from './stages';

describe('nextSelection', () => {
  it('follows the last item clicked', () => {
    expect(getNextSelection(['slew', 'auto'], true)).toEqual(['auto']);
    expect(getNextSelection(['slew', 'all'], true)).toEqual([]);
    expect(getNextSelection(['auto', 'fvc', 'slew'], true)).toEqual([
      'fvc',
      'slew',
    ]);
  });

  it('goes back to the default without stages', () => {
    expect(getNextSelection([], true)).toEqual(['auto']);
    expect(getNextSelection([], false)).toEqual([]);
  });
});

describe('toggleStage', () => {
  it('adds and removes stages', () => {
    const toggle = (selected: string[], stage: string) =>
      getNextSelection(toggleStage(selected, stage), true);
    expect(toggle(['auto'], 'slew')).toEqual(['slew']);
    expect(toggle([], 'slew')).toEqual(['slew']);
    expect(toggle(['slew'], 'fvc')).toEqual(['slew', 'fvc']);
    expect(toggle(['slew', 'fvc'], 'slew')).toEqual(['fvc']);
    expect(toggle(['fvc'], 'fvc')).toEqual(['auto']);
  });
});

describe('getSteps', () => {
  it('shows all of them, with concurrent stages in the same position', () => {
    const steps = getSteps('expose', new Map());
    expect(steps.map((step) => [step.label, step.position])).toEqual([
      ['Prepare', 0],
      ['BOSS', 1],
      ['APOGEE', 1],
      ['Cleanup', 2],
    ]);
  });

  it('marks the stages that are not reported', () => {
    const steps = getSteps(
      'goto_field',
      new Map([
        ['prepare', 'finished'],
        [' reconfigure', ' active '],
        ['guide', 'waiting'],
      ])
    );
    expect(steps).toHaveLength(12);
    const reported = steps.filter((step) => !step.skipped);
    expect(reported.map((step) => [step.name, step.position])).toEqual([
      ['prepare', 0],
      ['reconfigure', 1],
      ['guide', 8],
    ]);
    expect(reported[0].completed).toBe(true);
    expect(reported[0].selectable).toBe(false);
    expect(reported[1].active).toBe(true);
    expect(reported[1].selectable).toBe(true);
  });

  it('marks failures and only the first cancelled stage', () => {
    const steps = getSteps(
      'apogee_dome_flat',
      new Map([
        ['ffs', 'cancelled'],
        ['expose', 'cancelled'],
        ['cleanup', 'failed'],
      ])
    );
    expect(steps.map((step) => step.failed)).toEqual([
      false,
      true,
      false,
      false,
      true,
    ]);
  });
});

describe('stage status', () => {
  const status = new Map([
    ['prepare', 'finished'],
    ['expose_apogee', 'failing'],
    ['expose_boss', 'cancelling'],
  ]);

  it('gets the running stages of the macro', () => {
    expect(getRunningStages('expose', status)).toEqual([
      'expose_apogee',
      'expose_boss',
    ]);
  });

  it('syncs the selection with the running macro', () => {
    const one = new Map([
      ['prepare', 'active'],
      ['expose_boss', 'waiting'],
    ]);
    expect(syncSelection('expose', ['auto'], one)).toEqual(['expose_boss']);
    // Not known, or only the stages that cannot be selected.
    expect(syncSelection('expose', ['auto'], new Map())).toEqual(['auto']);
    expect(
      syncSelection('expose', ['expose_boss'], new Map([['prepare', 'active']]))
    ).toEqual(['expose_boss']);
    // All the stages.
    expect(syncSelection('expose', ['auto'], status)).toEqual(['auto']);
    expect(syncSelection('expose', ['expose_boss'], status)).toEqual([]);
  });

  it('tells if it failed or was cancelled', () => {
    expect(getStagesResult(status)).toEqual({ failed: true, cancelled: true });
    expect(getStagesResult(new Map())).toEqual({
      failed: false,
      cancelled: false,
    });
  });
});
