/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: groupCheckboxes.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, it } from 'vite-plus/test';
import groupCheckboxes from './groupCheckboxes';

it('puts together the checkboxes that are next to each other', () => {
  const getNames = (parameters: Record<string, { type?: string }>) =>
    groupCheckboxes(Object.entries(parameters)).map((row) =>
      row.map(([name]) => name)
    );
  const boolean = { type: 'boolean' };
  expect(
    getNames({ a: boolean, b: {}, c: {}, d: boolean, e: boolean, f: {} })
  ).toEqual([['a'], ['b'], ['c'], ['d', 'e'], ['f']]);
  expect(getNames({})).toEqual([]);
});
