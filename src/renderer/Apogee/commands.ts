/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: commands.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export const STOP_EXPOSURE = 'apogee expose stop';

export function getCollimatorMoveCommand(
  axis: 'piston' | 'pitch' | 'yaw',
  sign: -1 | 1,
  increment: string
) {
  return `apogee coll ${axis}=${sign * Number(increment)}`;
}

/** Opens the cold shutter unless we know that it is open. */
export function getColdShutterCommand(isOpen: boolean | null) {
  return `apogee shutter ${isOpen !== true ? 'open' : 'close'}`;
}

export function getLedCommand(mask: number) {
  return `apogee shutter ledControl=${mask}`;
}

export function getCalShutterCommand(isOpen: boolean | null) {
  return `apogeecal ${isOpen !== true ? 'shutterOpen' : 'shutterClose'}`;
}

export function getCalSourceCommand(name: string, isOn: boolean | null) {
  const quoted = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `apogeecal ${isOn !== true ? 'sourceOn' : 'sourceOff'} source="${quoted}"`;
}

/** The actor also opens or closes the shutter of the cal box. */
export function getFpiShutterCommand(action: 'open' | 'close') {
  return `apogeefpi ${action}`;
}
