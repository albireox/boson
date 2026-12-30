/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-30
 *  @Filename: actors.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { describe, expect, it } from 'vite-plus/test';
import { getActors } from './actors';

describe('getActors', () => {
  const connected = (...values: unknown[]) => ({ values }) as Keyword;

  it('joins all the actors, without repeating them', () => {
    expect(
      getActors(
        connected('tcc', 'hub', 'hal'),
        ['hal', 'boss'],
        new Set(['mcp', 'tcc'])
      )
    ).toEqual(['boss', 'hal', 'hub', 'mcp', 'tcc']);
  });

  it('works if the server does not have a list', () => {
    expect(getActors(undefined, ['tcc', 'hal'], new Set())).toEqual([
      'hal',
      'tcc',
    ]);
    // Without any actor.
    expect(getActors(connected(''), [], new Set())).toEqual([]);
  });
});
