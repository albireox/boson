/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: commands.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The commands that the window sends.

import { MACROS } from './macros';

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
  if (stages.includes('auto')) {
    command += ' --auto';
  } else {
    // An empty selection is all the stages, and HAL does not start
    // goto-field without a list: name every stage (#62).
    const selected = stages.length > 0 ? stages : MACROS.goto_field.stages;
    command += ` -s ${selected.join(',')}`;
  }

  if (guiderTime.trim() !== '')
    command += ` --guider-time ${guiderTime.trim()}`;
  if (fixedAltAz) command += ' --fixed-altaz';
  command += keepOffsets ? ' --keep-offsets' : ' --no-keep-offsets';
  if (hartmann) command += ' --with-hartmann';
  return command;
}

export interface ExposeOptions {
  /** `expose_boss` or `expose_apogee`. Empty means both. */
  stages: string[];
  /** HAL sets the times, from the design. It does not apply if only APOGEE exposes. */
  autoTimes: boolean;
  bossTime: string;
  /** For each dither. With both instruments it can be empty, to match the BOSS time. */
  apogeeReads: string;
  count: string;
  pairs: boolean;
}

/** Which instruments expose, and whether the user sets the times. */
export function getInstruments({ stages, autoTimes }: ExposeOptions) {
  const hasBoss = stages.length === 0 || stages.includes('expose_boss');
  const hasApogee = stages.length === 0 || stages.includes('expose_apogee');
  // Without BOSS each dither would have the time for a BOSS exposure.
  return { hasBoss, hasApogee, isManual: !autoTimes || !hasBoss };
}

/** Which of the values that are used are not valid. */
export function getExposeErrors(options: ExposeOptions) {
  const { hasBoss, hasApogee, isManual } = getInstruments(options);
  const time = options.bossTime.trim();
  const reads = options.apogeeReads.trim();
  const isTime = /^(\d+\.?\d*|\.\d+)$/.test(time) && Number(time) > 0;
  const canMatch = hasBoss && reads === '';
  return {
    bossTime: isManual && hasBoss && !isTime,
    apogeeReads:
      isManual && hasApogee && !canMatch && parseCount(reads) === null,
    count: parseCount(options.count) === null,
  };
}

/**
 * The command of the expose macro, or `null` if a value is not valid. With `modify` it
 * changes the macro that is running. HAL then does not change the instruments, and does
 * not remember the previous options. See `expose.py`, in the commands of HAL.
 */
export function getExposeCommand(options: ExposeOptions, modify = false) {
  if (Object.values(getExposeErrors(options)).some(Boolean)) return null;

  const { stages, bossTime, apogeeReads, count, pairs } = options;
  const { hasBoss, hasApogee, isManual } = getInstruments(options);
  const command = ['hal expose'];

  if (modify) command.push('--modify');
  if (!hasBoss || !hasApogee) command.push(`-s ${stages.join(',')}`);
  command.push(pairs ? '--pairs' : '--no-pairs');

  if (isManual && hasBoss) command.push(`-b ${bossTime.trim()}`);
  // Without the reads HAL matches the duration of the BOSS exposures.
  if (isManual && hasApogee && apogeeReads.trim() !== '') {
    command.push(`--reads ${parseCount(apogeeReads)}`);
  }

  command.push(`--count ${parseCount(count)}`);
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
