/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: offset.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  DEFAULT_OFFSET,
  getAxes,
  getCurrentOffset,
  getOffset,
  getOffsetTypes,
  type Offset,
} from './offset';

const get = (
  offset: Partial<Offset>,
  observatory = 'APO',
  angle: number | undefined = 90
) => getOffset({ ...DEFAULT_OFFSET, ...offset }, observatory, angle);

function keyword(...values: unknown[]): Keyword {
  return { id: 1, date: 0, name: '', values, commander: null, code: 'i' };
}

describe('offsets at APO', () => {
  it('converts the arcseconds to degrees', () => {
    expect(get({ x: '36', y: '-1:30' }).command).toBe(
      'tcc offset arc 0.0100000, -0.0250000 /computed'
    );
    expect(get({ x: '36', mode: 'absolute' }).command).toBe(
      'tcc offset arc 0.0100000, 0.0000000 /pAbsolute /computed'
    );
    expect(get({ type: 'boresight', y: '3.6' }).command).toBe(
      'tcc offset boresight 0.0000000, 0.0010000 /computed'
    );
  });

  it('has the rotator in degrees', () => {
    expect(get({ type: 'rotator', x: '-1.5', y: 'ignored' }).command).toBe(
      'tcc offset rotator -1.500000 /computed'
    );
  });

  it('rotates the offsets in the axes of the instrument', () => {
    // As `_objFromInst` in STUI, by minus the angle.
    expect(get({ type: 'arcXY', x: '36' }).command).toBe(
      'tcc offset arc 0.0000000, -0.0100000 /computed'
    );
    const unknown = getOffset(
      { ...DEFAULT_OFFSET, type: 'arcXY', x: '36' },
      'APO',
      undefined
    );
    expect(unknown.command).toBeUndefined();
    expect(unknown.problem).toMatch(/not known/);
  });
});

describe('offsets at LCO', () => {
  it('does not use the qualifiers of APO', () => {
    expect(get({ x: '36', y: '72', mode: 'absolute' }, 'LCO').command).toBe(
      'lcotcc offset arc 0.0100000, 0.0200000'
    );
  });

  it('has the rotator in arcseconds', () => {
    expect(get({ type: 'rotator', x: '0.5' }, 'LCO').command).toBe(
      'lcotcc offset rotator 1800.000'
    );
  });

  it('only has two types', () => {
    expect(getOffsetTypes('LCO').map(({ type }) => type)).toEqual([
      'arc',
      'rotator',
    ]);
  });
});

describe('wrong offsets', () => {
  it('needs at least one value', () => {
    expect(get({}).command).toBeUndefined();
    expect(get({}).errors).toEqual({});
    expect(get({ x: '0' }).command).toBeDefined();
  });

  it('does not create the command', () => {
    expect(get({ x: 'a', y: '1' })).toMatchObject({
      errors: { x: 'Not a valid number' },
      command: undefined,
    });
    expect(get({ x: '1', y: '-3601' })).toMatchObject({
      errors: { y: 'The maximum is 3600' },
      command: undefined,
    });
  });
});

describe('current offset', () => {
  const keywords = {
    'tcc.ObjArcOff': keyword(0.01, 0, 1, 0, 0, 1),
    'tcc.Boresight': keyword(0.001, 0, 1, -0.002, 0, 1),
    'tcc.ObjInstAng': keyword(90, 0, 1),
    'tcc.RotPos': keyword(12, 0, 1),
  };

  it('uses the same units and directions as the command', () => {
    expect(getCurrentOffset('arc', keywords)).toEqual([36, 0]);
    const [x, y] = getCurrentOffset('arcXY', keywords) ?? [];
    expect(x).toBeCloseTo(0, 9);
    expect(y).toBeCloseTo(36, 9);
    expect(getCurrentOffset('boresight', keywords)?.[1]).toBeCloseTo(-7.2, 9);
    expect(getCurrentOffset('rotator', keywords)).toEqual([12]);
  });

  it('may not be known', () => {
    const empty = {
      ...keywords,
      'tcc.ObjArcOff': undefined,
      'tcc.RotPos': keyword(null, 0, 1),
    };
    expect(getCurrentOffset('arc', empty)).toBeUndefined();
    expect(getCurrentOffset('rotator', empty)).toBeUndefined();
    expect(
      getCurrentOffset('arcXY', { ...keywords, 'tcc.ObjInstAng': undefined })
    ).toBeUndefined();
  });

  it('names the axes', () => {
    expect(getAxes('arc', ['RA', 'Dec'])).toEqual(['RA', 'Dec']);
    expect(getAxes('arc', ['', ''])).toEqual(['X', 'Y']);
    expect(getAxes('boresight', ['RA', 'Dec'])).toEqual(['X', 'Y']);
    expect(getAxes('rotator', ['RA', 'Dec'])).toEqual(['Rot']);
  });
});
