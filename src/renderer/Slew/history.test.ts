/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: history.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { addItem, parseHistory } from './history';

const item = (label: string) => ({ label, value: { a: label } });

describe('history', () => {
  it('has the last item at the top, without repeating it', () => {
    const items = [item('x'), item('y')];
    expect(addItem(items, item('y'))).toEqual([item('y'), item('x')]);
    const many = Array.from({ length: 30 }, (_, index) => item(`${index}`));
    expect(addItem(many, item('new'))).toHaveLength(15);
  });

  it('adds what is missing in the stored items', () => {
    const text = JSON.stringify([
      { label: 'x', value: { a: 1 } },
      { label: 3, value: {} },
      { label: 'y', value: null },
      null,
    ]);
    expect(parseHistory(text, { a: 0, b: 2 })).toEqual([
      { label: 'x', value: { a: 1, b: 2 } },
    ]);
  });

  it('ignores what it does not understand', () => {
    for (const text of [null, '', '{', '{}', 'null']) {
      expect(parseHistory(text, {})).toEqual([]);
    }
  });
});
