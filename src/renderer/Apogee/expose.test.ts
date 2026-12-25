/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: expose.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  getDitherCommand,
  type ExposeAction,
  getExposeCommand,
  exposeReducer,
  getOptions,
  getSequenceCommands,
  initialExposeState,
} from './expose';

function state(...actions: ExposeAction[]) {
  return actions.reduce(exposeReducer, initialExposeState);
}

const user = (field: 'dither' | 'position' | 'type' | 'reads', value: string) =>
  ({ name: 'user', field, value }) as const;
const dither = (...values: unknown[]) =>
  ({ name: 'apogee.ditherPosition', values }) as const;
const exposure = (...values: unknown[]) =>
  ({ name: 'apogee.exposureState', values }) as const;

describe('exposure options', () => {
  it('follows the instrument until the user changes them', () => {
    const changed = state(exposure('Done', 'DARK', 47), user('reads', '10'));
    expect(getOptions(changed)).toMatchObject({ type: 'Dark', reads: '10' });

    const next = exposeReducer(changed, exposure('Done', 'Object', 20));
    expect(getOptions(next)).toMatchObject({ type: 'Object', reads: '10' });

    // Once they match, it follows again.
    const caught = exposeReducer(next, exposure('Done', 'Object', 10));
    const after = exposeReducer(caught, exposure('Done', 'Object', 30));
    expect(getOptions(after).reads).toBe('30');
  });

  it('matches the type when the list arrives', () => {
    const result = state(exposure('Done', 'QUARTZFLAT', 3), {
      name: 'apogee.exposureTypeList',
      values: ['Object', 'QuartzFlat'],
    });
    expect(getOptions(result).type).toBe('QuartzFlat');
  });

  it('only moves the dither if needed', () => {
    expect(getDitherCommand(state(), null)).toBe(null);
    expect(getDitherCommand(state(user('dither', 'B')), null)).toBe(
      'apogee dither namedpos=B'
    );
    expect(getDitherCommand(state(dither(13, 'B')), null)).toBe(null);

    const any = (position: string) =>
      state(dither(12.5, '?'), user('position', position));
    const range = { minimum: 0, maximum: 20 };
    expect(getDitherCommand(any('12.5'), range)).toBe(null);
    expect(getDitherCommand(any('13'), range)).toBe(
      'apogee dither pixelpos=13.00'
    );
    expect(() => getDitherCommand(any('30'), range)).toThrow('0 to 20 pixels');
    expect(() => getDitherCommand(any(''), null)).toThrow('not valid');
    // The user has not asked to move it.
    expect(getDitherCommand(state(dither(30, '?')), range)).toBe(null);
    expect(getDitherCommand(state(dither(null, '?')), range)).toBe(null);
  });

  it('builds the expose command', () => {
    expect(getExposeCommand(state(), ' ')).toBe(
      'apogee expose nreads=60; object=Object'
    );
    expect(getExposeCommand(state(user('reads', '1e1')), ' a "b" ')).toBe(
      'apogee expose nreads=10; object=Object; comment="a \\"b\\""'
    );
    expect(() => getExposeCommand(state(user('reads', '1.5')), '')).toThrow();
  });

  it('lists the commands in the order in which they are sent', () => {
    const expose = 'apogee expose nreads=60; object=Object';
    expect(getSequenceCommands(state(), null, '').commands).toEqual([expose]);
    expect(
      getSequenceCommands(state(user('dither', 'B')), null, '').commands
    ).toEqual(['apogee dither namedpos=B', expose]);

    // None of them if one is not valid.
    const wrong = state(user('dither', 'B'), user('reads', ''));
    expect(getSequenceCommands(wrong, null, '')).toEqual({
      problem: 'Must specify number of reads',
    });
  });
});
