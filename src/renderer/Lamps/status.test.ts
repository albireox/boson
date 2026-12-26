/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: status.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  getLamp,
  getLampCommand,
  formatAltitude,
  LAMP_IDS,
  LAMP_KEYWORDS,
} from './status';

function keyword(value: unknown): Keyword {
  return {
    id: 1,
    date: 1,
    name: '',
    values: [value],
    commander: null,
    code: 'i',
  } as Keyword;
}

describe('lamps', () => {
  it('creates the commands', () => {
    expect(LAMP_IDS.map((id) => getLampCommand(id, true))).toEqual([
      'lcotcc ff on',
      'lcolamps on FF',
      'lcolamps on HeAr',
      'lcolamps on Ne',
      'lcolamps on Laser',
    ]);
    expect(getLampCommand('tcs', false)).toBe('lcotcc ff off');
    expect(getLampCommand('hear', false)).toBe('lcolamps off HeAr');
  });

  it('has a keyword for each lamp', () => {
    expect(new Set(LAMP_KEYWORDS).size).toBe(LAMP_IDS.length);
  });

  it('shows the state', () => {
    const get = (value: unknown) =>
      getLamp('hear', { 'lcolamps.HeAr': keyword(value) });
    expect(get('ON')).toMatchObject({ text: 'On', isOn: true });
    expect(get('WARMING')).toMatchObject({ text: 'Warming up', tone: 'info' });
    expect(get('OFF')).toMatchObject({ text: 'Off', isOn: false });
    expect(get('UNKNOWN')).toMatchObject({ tone: 'unknown', isOn: undefined });
    expect(getLamp('hear', {})).toMatchObject({ text: 'Unknown' });
  });

  it('gets the lamp of the TCS from the TCC', () => {
    const get = (value: unknown) =>
      getLamp('tcs', { 'lcotcc.ffLamp': keyword(value) }).isOn;
    expect(['T', 'F', true, false, '?', null].map(get)).toEqual([
      true,
      false,
      true,
      false,
      undefined,
      undefined,
    ]);
  });

  it('shows the altitude of the telescope', () => {
    const axes = { ...keyword(0), values: [120.5, 44.96, 10] };
    expect(formatAltitude(axes, 1)).toBe('45.0°');
  });

  it('shows the altitude of the screen only if it is known', () => {
    expect(formatAltitude(keyword(45.123))).toBe('45.1°');
    expect(formatAltitude(keyword(-999))).toBe('?');
    expect(formatAltitude(keyword(NaN))).toBe('?');
    expect(formatAltitude(undefined)).toBe('?');
  });
});
