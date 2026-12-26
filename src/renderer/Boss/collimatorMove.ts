/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: collimatorMove.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The moves of the collimator at LCO. See `move` in `mech_commands.py`, in yao, which also
// checks the range of the motors and that they are not already moving.

export const MOTOR_OPTIONS = {
  all: 'All',
  a: 'A',
  b: 'B',
  c: 'C',
} as const;

export type MotorOption = keyof typeof MOTOR_OPTIONS;

export type MoveMode = 'relative' | 'absolute';

export interface Move {
  motor: MotorOption;
  mode: MoveMode;
  /** What the user wrote, in microns. */
  value: string;
}

export const DEFAULT_MOVE: Move = { motor: 'all', mode: 'relative', value: '' };

/** Moves all the motors to their central position, which is decided by yao. */
export const CENTER_COMMAND = 'yao mech move --center';

function getMoveCommand({ motor, mode }: Move, value: number) {
  // `--absolute` only accepts one motor.
  if (motor === 'all' && mode === 'absolute') {
    return `${CENTER_COMMAND} --center-position ${value}`;
  }
  const options = [
    motor === 'all' ? '' : ` --motor ${motor}`,
    mode === 'absolute' ? ' --absolute' : '',
    // Otherwise a negative number is read as an option.
    value < 0 ? ' --' : '',
  ].join('');
  return `yao mech move${options} ${value}`;
}

export interface MoveResult {
  /** Missing if the move is not complete, or not valid. */
  command?: string;
  /** What is wrong with the value. */
  problem?: string;
  /** The positions after the move of the motors for which they are known. */
  after: (number | undefined)[];
}

/** The positions are those of the three motors, only if they are current. */
export function getMove(
  move: Move,
  positions: readonly (number | undefined)[]
): MoveResult {
  const text = move.value.trim().replace(/^\u2212/, '-');
  if (text === '') return { after: [...positions] };
  if (!/^[+-]?\d+$/.test(text)) {
    return { problem: 'It must be an integer', after: [...positions] };
  }

  const value = Number(text);
  if (move.mode === 'relative' && value === 0) {
    return { problem: 'It cannot be zero', after: [...positions] };
  }
  if (move.mode === 'absolute' && value < 0) {
    return { problem: 'It cannot be negative', after: [...positions] };
  }

  const after = (['a', 'b', 'c'] as const).map((motor, index) => {
    const position = positions[index];
    if (move.motor !== 'all' && move.motor !== motor) return position;
    if (move.mode === 'absolute') return value;
    return position === undefined ? undefined : position + value;
  });
  return { command: getMoveCommand(move, value), after };
}
