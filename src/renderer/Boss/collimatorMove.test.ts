/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: collimatorMove.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { DEFAULT_MOVE, getMove, type Move } from './collimatorMove';

const POSITIONS = [1500, 1510, undefined];

const get = (move: Partial<Move>) =>
  getMove({ ...DEFAULT_MOVE, ...move }, POSITIONS);

describe('getMove', () => {
  it('moves all the motors', () => {
    expect(get({ value: '100' })).toEqual({
      command: 'yao mech move 100',
      after: [1600, 1610, undefined],
    });
    expect(get({ value: '1400', mode: 'absolute' })).toEqual({
      command: 'yao mech move --center --center-position 1400',
      after: [1400, 1400, 1400],
    });
  });

  it('moves one motor', () => {
    expect(get({ motor: 'b', value: '+25' })).toEqual({
      command: 'yao mech move --motor b 25',
      after: [1500, 1535, undefined],
    });
    expect(get({ motor: 'c', value: '1400', mode: 'absolute' })).toEqual({
      command: 'yao mech move --motor c --absolute 1400',
      after: [1500, 1510, 1400],
    });
  });

  it('does not send a negative number as an option', () => {
    expect(get({ value: '-100' }).command).toBe('yao mech move -- -100');
    expect(get({ value: '\u2212100', motor: 'a' }).command).toBe(
      'yao mech move --motor a -- -100'
    );
  });

  it('rejects the values that are not valid', () => {
    for (const value of ['1.5', '1e3', 'a', '1 2', '--5', '0', '-0']) {
      const { command, problem, after } = get({ value });
      expect(command).toBeUndefined();
      expect(problem).toBeDefined();
      expect(after).toEqual(POSITIONS);
    }
    expect(get({ value: '-5', mode: 'absolute' }).command).toBeUndefined();
  });

  it('waits until there is a value', () => {
    expect(get({ value: ' ' })).toEqual({ after: POSITIONS });
  });
});
