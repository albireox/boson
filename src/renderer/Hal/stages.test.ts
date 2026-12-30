/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: stages.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  getReportedOrder,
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

  it('uses the order that HAL reports', () => {
    const get = (order?: string[]) =>
      getSteps('goto_field', new Map(), order).map(
        ({ label, position }) => `${position} ${label}`
      );
    const start = [
      '0 Prepare',
      '1 Slew',
      '1 Reconf.',
      '2 FVC',
      '3 Reslew',
      '3 Lamps',
    ];
    const end = ['7 Acquire', '8 Guide', '9 Cleanup'];
    const normal = [...start, '4 Flat', '5 Hartmann', '6 Arc', ...end];
    expect(get()).toEqual(normal);

    // A RM field at APO, with all the stages.
    const stages = ['slew', 'reconfigure', 'fvc', 'reslew', 'lamps'];
    const calibrations = ['boss_hartmann', 'boss_arcs', 'boss_flat'];
    expect(
      get([
        'prepare',
        ...stages,
        ...calibrations,
        'acquire',
        'guide',
        'cleanup',
      ])
    ).toEqual([...start, '4 Hartmann', '5 Arc', '6 Flat', ...end]);

    // Without the Hartmann, which is not going to run.
    expect(get(['prepare', 'boss_arcs', 'boss_flat', 'cleanup'])).toEqual([
      ...start,
      '4 Arc',
      '5 Hartmann',
      '6 Flat',
      ...end,
    ]);
    // Only some of them, in the normal order.
    expect(get(['prepare', 'lamps', 'unknown', 'guide'])).toEqual(normal);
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

describe('getReportedOrder', () => {
  it('is only known during a run', () => {
    const get = (...values: string[]) =>
      getReportedOrder(
        new Map(values.map((value, index) => [`stage${index}`, value]))
      );
    expect(get('finished', 'active', 'waiting')).toEqual([
      'stage0',
      'stage1',
      'stage2',
    ]);
    expect(get('finished', 'cancelling')).toEqual(['stage0', 'stage1']);
    expect(get('waiting', 'waiting')).toBeUndefined();
    expect(get('finished', 'finished')).toBeUndefined();
    expect(get()).toBeUndefined();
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
