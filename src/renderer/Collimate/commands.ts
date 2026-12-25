/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: commands.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The commands of the collimation window.

import type { CommandResult } from 'renderer/api';

/** Whether it is a number that can be part of a command as the user wrote it. */
export function isValidNumber(text: string) {
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(text.trim());
}

export function isValidExposureTime(text: string) {
  return isValidNumber(text) && Number(text) >= 0;
}

/** `undefined` if one of the values is not a number. */
export function getSlewCommand(
  az: string,
  alt: string,
  minMag: string,
  maxMag: string
) {
  if (![az, alt, minMag, maxMag].every(isValidNumber)) return undefined;
  // The space at the end is part of the command.
  return `tcc track ${az}, ${alt} obs/pterr/rottype=object/rotang=0/magRange=(${minMag}, ${maxMag}) `;
}

/** How much to move the rotator so that GFA2 is at the angle `gfaAng`. */
export function getDeltaRotation(rotPos: number, gfaAng: number) {
  const delta = gfaAng - (rotPos + 90);
  // The rotator of the 2.5 m telescope must stay between -180 and 360 degrees.
  if (rotPos + delta < -160) return delta + 360;
  if (rotPos + delta > 340) return delta - 360;
  return delta;
}

/**
 * Rotates, and takes an image with each camera at the position of the field. Empty if one
 * of the values is not valid.
 */
export function getExposeCommands(
  rotPos: number,
  gfaAng: string,
  expTime: string
) {
  if (!isValidNumber(gfaAng) || !isValidExposureTime(expTime)) return [];

  // gfa5 must be exposed before gfa2, or the image of gfa2 is not shown.
  return [
    `tcc offset rotator ${getDeltaRotation(rotPos, Number(gfaAng))} /computed`,
    'tcc offset inst 0, -1.47 /pabsolute/computed',
    `fliswarm talk -n gfa5 expose ${expTime}`,
    'tcc offset inst 0, 1.47 /pabsolute/computed',
    `fliswarm talk -n gfa2 expose ${expTime}`,
    'tcc offset inst 0, 0 /pabsolute/computed',
  ];
}

export type Mirror = 'M1' | 'M2';

/** The names of the mirrors in the TCC. See `mirrorDeviceSet.py` in tcc. */
const MIRROR_DEVICES: Record<Mirror, string> = { M1: 'prim', M2: 'sec' };

/**
 * Moves a mirror without introducing coma in the direction `gfaAng`. Empty if there is
 * nothing to move, or one of the values is not valid.
 */
export function getComaFreeCommands(
  mirror: Mirror,
  gfaAng: string,
  translation: string
) {
  if (!isValidNumber(gfaAng) || !isValidNumber(translation)) return [];

  const device = MIRROR_DEVICES[mirror];
  const tiltFactor = mirror === 'M1' ? 0.04393 : 0.19116;
  const distance = Number(translation);
  const angle = (Number(gfaAng) * Math.PI) / 180.0;
  const round = (value: number) => Math.round(value * 100.0) / 100.0;

  const xTrans = round(distance * Math.cos(angle));
  const yTrans = round(distance * Math.sin(angle));
  const xTilt = round(-1.0 * yTrans * tiltFactor);
  const yTilt = round(xTrans * tiltFactor);

  const x = {
    move: Math.abs(xTrans) > 0,
    command: `tcc talk ${device} "offset 0.0, 0.0, ${yTilt}, ${xTrans}, 0.0"`,
  };
  const y = {
    move: Math.abs(yTrans) > 0,
    command: `tcc talk ${device} "offset 0.0, ${xTilt}, 0.0, 0.0, ${yTrans}"`,
  };

  // The order depends on the direction of the translation.
  return (distance < 0 ? [x, y] : [y, x])
    .filter((axis) => axis.move)
    .map((axis) => axis.command);
}

export interface SequenceFailure {
  command: string;
  error: string | null;
  /** The commands that were sent before, and succeeded. */
  completed: string[];
  notSent: string[];
}

/** Sends the commands one after the other, stopping at the first one that fails. */
export async function runSequence(
  commands: readonly string[],
  send: (command: string) => Promise<CommandResult>
): Promise<SequenceFailure | null> {
  for (const [index, command] of commands.entries()) {
    let error: string | null;
    try {
      const result = await send(command);
      if (result.succeeded) continue;
      error = result.error;
    } catch (reason) {
      error = reason instanceof Error ? reason.message : String(reason);
    }
    return {
      command,
      error,
      completed: commands.slice(0, index),
      notSent: commands.slice(index + 1),
    };
  }
  return null;
}

/** Whether the failure may have left the instrument with an offset. */
export function mayBeOffset({ command, completed }: SequenceFailure) {
  return [...completed, command].some((sent) =>
    sent.startsWith('tcc offset inst ')
  );
}
