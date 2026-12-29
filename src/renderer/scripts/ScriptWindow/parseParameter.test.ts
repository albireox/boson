/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: parseParameter.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { expect, test } from 'vite-plus/test';
import parseParameter from './parseParameter';

test('accepts only valid values', () => {
  const parameter = { label: '', default: 1, min: 1, max: 5 };
  expect(parseParameter('1.5', parameter)).toBe(1.5);
  expect(parseParameter('5', parameter)).toBe(5);
  for (const text of ['', ' ', 'a', '0', '5.1', 'Infinity', 'NaN']) {
    expect(parseParameter(text, parameter)).toBeNull();
  }
  expect(parseParameter('-1e3', { label: '', default: 1 })).toBe(-1000);
  expect(parseParameter('1.5', { ...parameter, integer: true })).toBeNull();
});

test('converts the booleans', () => {
  for (const value of [true, false]) {
    const parameter = { type: 'boolean', label: '', default: value } as const;
    expect(parseParameter(String(value), parameter)).toBe(value);
  }
});

test('does not change the text', () => {
  const parameter = { type: 'text', label: '', default: '' } as const;
  for (const text of ['', ' tcc ping\n\n12 ', '1']) {
    expect(parseParameter(text, parameter)).toBe(text);
  }
});
