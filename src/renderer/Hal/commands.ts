/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: commands.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The commands that the window sends.

import { EXPOSE_DEFAULTS } from './macros';

export interface GotoFieldOptions {
  /** The selected stages. Empty means all. */
  stages: string[];
  guiderTime: string;
  fixedAltAz: boolean;
  keepOffsets: boolean;
  hartmann: boolean;
}

export function getGotoFieldCommand(options: GotoFieldOptions) {
  const { stages, guiderTime, fixedAltAz, keepOffsets, hartmann } = options;

  let command = 'hal goto-field';
  if (stages.includes('auto')) command += ' --auto';
  else if (stages.length > 0) command += ` -s ${stages.join(',')}`;

  if (guiderTime.trim() !== '')
    command += ` --guider-time ${guiderTime.trim()}`;
  if (fixedAltAz) command += ' --fixed-altaz';
  command += keepOffsets ? ' --keep-offsets' : ' --no-keep-offsets';
  if (hartmann) command += ' --with-hartmann';
  return command;
}

export interface ExposeOptions {
  stages: string[];
  bossTime: string;
  apogeeReads: string;
  count: string;
  pairs: boolean;
}

/** With `newCount`, the command that changes the count of the running macro. */
export function getExposeCommand(options: ExposeOptions, newCount?: string) {
  const { stages, bossTime, apogeeReads, count, pairs } = options;
  const command = ['hal expose'];

  if (newCount !== undefined) command.push('--modify');

  const joined = stages.filter((stage) => stage !== 'auto').join(',');
  if (joined.length > 0) command.push(`-s ${joined}`);

  command.push(pairs ? '--pairs' : '--no-pairs');

  if (stages.length === 0 || stages.includes('expose_boss')) {
    command.push(`-b ${bossTime || EXPOSE_DEFAULTS.bossExptime}`);
  } else if (stages.includes('expose_apogee')) {
    command.push(`--reads ${apogeeReads || EXPOSE_DEFAULTS.apogeeReads}`);
  }

  command.push(`--count ${newCount ?? (count || EXPOSE_DEFAULTS.count)}`);
  return command.join(' ');
}

/** The name of the auto-pilot macro, which changed in HAL 1.2. */
export function getAutoPilotMacroName(halVersion: string | undefined) {
  if (halVersion === undefined) return 'auto-pilot';
  const [major, minor] = halVersion.split('.').map(Number);
  return major > 1 || (major === 1 && minor >= 2) ? 'auto_pilot' : 'auto';
}

function getAutoPilotActorCommand(macro: string) {
  return macro === 'auto' ? 'hal auto' : 'hal auto-pilot';
}

export interface AutoPilotOptions {
  preload: string;
  count: string;
  hartmann: boolean;
}

export function getAutoPilotStartCommand(
  macro: string,
  { preload, count, hartmann }: AutoPilotOptions
) {
  const flag = hartmann ? '--add-hartmann' : '';
  return `${getAutoPilotActorCommand(macro)} --preload-ahead ${preload} --count ${count} ${flag}`;
}

export function getAutoPilotStopCommand(macro: string, immediately: boolean) {
  return `${getAutoPilotActorCommand(macro)} --stop ${immediately ? '--now' : ''}`;
}

export function getAutoPilotHartmannCommand(macro: string, hartmann: boolean) {
  const flag = hartmann ? '--add-hartmann' : '--remove-hartmann';
  return `${getAutoPilotActorCommand(macro)} ${flag}`;
}

/** The number of exposures typed by the user, or `null` if it is not valid. */
export function parseCount(typed: string) {
  const count = typed.trim();
  return /^\d+$/.test(count) && Number(count) > 0 ? `${Number(count)}` : null;
}

export function getAutoPilotCountCommand(count: string) {
  return `hal auto --modify --count ${count}`;
}

export function getPauseCommand(macro: 'auto' | 'expose', paused: boolean) {
  return `hal ${macro} ${paused ? '--resume' : '--pause'}`;
}

/**
 * The command to load a design typed by the user, or `null` if it is not valid. If
 * it is empty, `jaeger` loads the next design in the queue of the scheduler.
 */
export function getLoadDesignCommand(typed: string) {
  const design = typed.trim();
  if (design === '') return 'jaeger configuration load';
  if (!/^\d+$/.test(design) || Number(design) === 0) return null;
  return `jaeger configuration load ${Number(design)}`;
}

export const scriptCommands = {
  getSteps: (script: string) => `hal script get-steps ${script}`,
  run: (script: string) => `hal script run ${script}`,
  cancel: (script: string) => `hal script cancel ${script}`,
};
