/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: parseLoop.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import parseLoop, { parseCycles } from './parseLoop';

it('reads commands and pauses', () => {
  expect(
    parseLoop('# Test\n\n  tcc offset arc 1, 0  \r\nwait 2.5\ntui wait 10\n')
  ).toEqual({
    steps: [
      { kind: 'command', line: 2, command: 'tcc offset arc 1, 0' },
      { kind: 'wait', line: 3, seconds: 2.5 },
      { kind: 'wait', line: 4, seconds: 10 },
    ],
    errors: [],
  });
});

it('finds the lines that are not valid', () => {
  const { steps, errors } = parseLoop(
    'tcc\nwait\nwait -1\nwait a\nwait 1e9\ntcc.a status'
  );
  expect(steps).toEqual([]);
  expect(errors.map(({ line }) => line)).toEqual([0, 1, 2, 3, 4, 5]);
  expect(errors[0].message).toBe('expected an actor and a command');
  expect(errors[5].message).toBe('invalid actor name "tcc.a"');
});

it('reads the number of cycles', () => {
  expect(parseCycles(' 12 ', 100)).toBe(12);
  expect(parseCycles('0', 100)).toBeUndefined();
  expect(parseCycles('101', 100)).toBeUndefined();
  expect(parseCycles('1.5', 100)).toBeUndefined();
  expect(parseCycles('', 100)).toBeUndefined();
});
