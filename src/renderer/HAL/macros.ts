/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: macros.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export interface Macro {
  stages: string[];
  preconditionStages: string[];
  cleanupStages: string[];
  /** Stages that run at the same time. */
  concurrent: string[][];
  descriptions: Record<string, string>;
}

export type MacroName = 'goto_field' | 'apogee_dome_flat' | 'expose';

export const MACROS: Record<MacroName, Macro> = {
  goto_field: {
    stages: [
      'slew',
      'reconfigure',
      'fvc',
      'reslew',
      'lamps',
      'boss_flat',
      'boss_hartmann',
      'boss_arcs',
      'acquire',
      'guide',
    ],
    preconditionStages: ['prepare'],
    cleanupStages: ['cleanup'],
    concurrent: [
      ['slew', 'reconfigure'],
      ['reslew', 'lamps'],
    ],
    descriptions: {
      reconfigure: 'Reconf.',
      boss_hartmann: 'Hartmann',
      fvc: 'FVC',
      boss_arcs: 'Arc',
      boss_flat: 'Flat',
    },
  },
  apogee_dome_flat: {
    stages: ['ffs', 'open_shutter', 'expose'],
    preconditionStages: ['gang_at_cart'],
    cleanupStages: ['cleanup'],
    concurrent: [['ffs', 'open_shutter']],
    descriptions: { gang_at_cart: 'Gang', ffs: 'FFS', open_shutter: 'Shutter' },
  },
  expose: {
    stages: ['expose_boss', 'expose_apogee'],
    preconditionStages: ['prepare'],
    cleanupStages: ['cleanup'],
    concurrent: [['expose_boss', 'expose_apogee']],
    descriptions: { expose_boss: 'BOSS', expose_apogee: 'APOGEE' },
  },
};

export const EXPOSE_DEFAULTS = {
  apogeeReads: '46',
  bossExptime: '900',
  pairs: true,
  count: '1',
};
