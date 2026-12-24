/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: apogee.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { CommandResult, Keyword } from 'renderer/api';
import * as commands from './commands';
import {
  ditherCommand,
  type ExposeAction,
  exposeCommand,
  exposeReducer,
  getOptions,
  initialExposeState,
} from './expose';
import { runSequence } from './sequence';
import {
  calBoxSummary,
  collimatorState,
  coldShutterOpen,
  ditherPosition,
  ditherState,
  isApogeeExposing,
  shutterSummary,
  sourceNames,
  sourceStates,
} from './status';
import { formatSignificant, getTelemetry } from './telemetry';
import { initialUtrState, utrReducer } from './utr';
import { parseLimits, toBoolean, toNumber } from './values';

function state(...actions: ExposeAction[]) {
  return actions.reduce(exposeReducer, initialExposeState);
}

const user = (field: 'dither' | 'position' | 'type' | 'reads', value: string) =>
  ({ name: 'user', field, value }) as const;
const dither = (...values: unknown[]) =>
  ({ name: 'apogee.ditherPosition', values }) as const;
const exposure = (...values: unknown[]) =>
  ({ name: 'apogee.exposureState', values }) as const;

describe('values', () => {
  it('reads booleans and numbers', () => {
    expect([true, 1, 'Open'].map(toBoolean)).toEqual([true, true, true]);
    expect([false, 0, 'off', null, '?'].map(toBoolean)).toEqual([
      false,
      false,
      false,
      null,
      null,
    ]);
    expect([null, '', 'x', '2.5'].map(toNumber)).toEqual([
      null,
      null,
      null,
      2.5,
    ]);
  });

  it('parses limit switches', () => {
    expect(parseLimits([false, false]).severity).toBe('normal');
    expect(parseLimits([true, false]).severity).toBe('warning');
    expect(parseLimits([false, null]).limits).toEqual(['0', '?']);
    expect(parseLimits([false, false, true, true]).severity).toBe('error');
  });
});

describe('status', () => {
  it('describes the dither', () => {
    expect(ditherPosition([12.994, 'A'], [true]).text).toBe('A = 12.99 pixels');
    expect(ditherPosition([12, '?'], [true]).text).toBe('12.00 pixels');
    expect(ditherPosition([12, 'A'], [false]).text).toBe('');
    expect(ditherState([false], undefined).text).toBe('Off');
    expect(ditherState([true], undefined).text).toBe('');
    expect(ditherState([true], [true, false]).text).toBe('Limits 1 0');
  });

  it('describes the collimator', () => {
    const off = [false, false, false, false, false, false];
    expect(collimatorState([true], off).text).toBe('OK');
    expect(collimatorState([true], undefined).text).toBe('Limits ? ? ? ? ? ?');
    expect(collimatorState([false], off).text).toBe('Off');
  });

  it('knows whether the cold shutter is open', () => {
    expect(coldShutterOpen([true, false])).toBe(true);
    expect(coldShutterOpen([false, true])).toBe(false);
    expect(coldShutterOpen([true, true])).toBe(null);
    expect(coldShutterOpen(undefined)).toBe(null);
  });

  it('summarises the shutter and the LEDs', () => {
    const summary = (leds: unknown[], cold = true) =>
      shutterSummary([true], [false, true], leds, cold);
    expect(summary([0])).toEqual({
      text: 'Closed; LEDs all off',
      severity: 'normal',
    });
    expect(summary([5]).text).toBe('Closed; LEDs 1 3 ON');
    expect(summary([15]).text).toBe('Closed; LEDs ALL ON');
    expect(summary([2], false).text).toBe('Open; LED 2 ON');
    expect(shutterSummary([true], [true, true], [0], true).severity).toBe(
      'error'
    );
    expect(shutterSummary([false], [], [], true).text).toBe('Off');
  });

  it('summarises the calibration box', () => {
    const names = ['ThArNe', 'UNe'];
    expect(calBoxSummary([true], [false], names, [false, true])).toEqual({
      text: 'Closed; UNe ON',
      severity: 'warning',
    });
    expect(calBoxSummary([true], [true], names, [false]).text).toBe(
      'Open; Sources ???'
    );
    expect(calBoxSummary([false], [], [], []).severity).toBe('error');
    expect(calBoxSummary(undefined, [], [], []).severity).toBe('warning');
    expect(sourceNames(['a', null])).toBe(null);
    expect(sourceStates(names, [true])).toEqual([null, null]);
  });

  it('knows when APOGEE is exposing', () => {
    expect(isApogeeExposing(['Exposing'])).toBe(true);
    expect(isApogeeExposing(['Stopping'])).toBe(false);
    expect(isApogeeExposing(undefined)).toBe(false);
  });
});

describe('telemetry', () => {
  it('formats values', () => {
    expect([1.2e-7, 0, 3.456, 250, null].map(formatSignificant)).toEqual([
      '1.2e-07',
      '0.0',
      '3.5',
      '2.5e+02',
      '?',
    ]);
  });

  it('raises alarms', () => {
    const telemetry = getTelemetry({
      'apogee.tempNames': ['a', 'b'],
      'apogee.temps': [77, null],
      'apogee.tempAlarms': [true, true],
      'apogee.tempThresholds': [80, 80],
    });
    expect(telemetry.summary).toBe('Bad');
    expect(telemetry.rows.slice(4).map((row) => row.severity)).toEqual([
      'error',
      'normal',
    ]);
  });

  it('warns about inconsistent temperatures', () => {
    const telemetry = getTelemetry({ 'apogee.tempNames': ['a'] });
    expect(telemetry.summary).toBe('Warning');
    expect(telemetry.consistent).toBe(false);
  });

  it('is only fine if all the alarms are known', () => {
    const values = {
      'apogee.vacuumAlarm': [false],
      'apogee.ln2Alarm': [false],
      'apogee.arrayPower': [true],
      'apogee.tempNames': ['a'],
      'apogee.temps': [77],
      'apogee.tempAlarms': [false],
      'apogee.tempThresholds': [80],
    };
    expect(getTelemetry(values).summary).toBe('OK');
    expect(getTelemetry({ ...values, 'apogee.ln2Alarm': [] }).summary).toBe(
      '?'
    );
    expect(getTelemetry({}).summary).toBe('?');
  });
});

describe('commands', () => {
  it('builds the commands of the devices', () => {
    expect(commands.collimatorMove('piston', -1, '25')).toBe(
      'apogee coll piston=-25'
    );
    expect(commands.collimatorMove('pitch', 1, '0.75')).toBe(
      'apogee coll pitch=0.75'
    );
    expect(commands.coldShutter(null)).toBe('apogee shutter open');
    expect(commands.coldShutter(true)).toBe('apogee shutter close');
    expect(commands.ledControl(5)).toBe('apogee shutter ledControl=5');
    expect(commands.calShutter(false)).toBe('apogeecal shutterOpen');
    expect(commands.calShutter(true)).toBe('apogeecal shutterClose');
    expect(commands.calSource('a"b\\', null)).toBe(
      'apogeecal sourceOn source="a\\"b\\\\"'
    );
    expect(commands.calSource('UNe', true)).toBe(
      'apogeecal sourceOff source="UNe"'
    );
    expect(commands.fpiShutter(null)).toBe('apogeefpi open');
    expect(commands.fpiShutter(true)).toBe('apogeefpi close');
  });
});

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
    expect(ditherCommand(state(), null)).toBe(null);
    expect(ditherCommand(state(user('dither', 'B')), null)).toBe(
      'apogee dither namedpos=B'
    );
    expect(ditherCommand(state(dither(13, 'B')), null)).toBe(null);

    const any = (position: string) =>
      state(dither(12.5, '?'), user('position', position));
    const range = { minimum: 0, maximum: 20 };
    expect(ditherCommand(any('12.5'), range)).toBe(null);
    expect(ditherCommand(any('13'), range)).toBe(
      'apogee dither pixelpos=13.00'
    );
    expect(() => ditherCommand(any('30'), range)).toThrow('0 to 20 pixels');
    expect(() => ditherCommand(any(''), null)).toThrow('not valid');
    // The user has not asked to move it.
    expect(ditherCommand(state(dither(30, '?')), range)).toBe(null);
    expect(ditherCommand(state(dither(null, '?')), range)).toBe(null);
  });

  it('builds the expose command', () => {
    expect(exposeCommand(state(), ' ')).toBe(
      'apogee expose nreads=60; object=Object'
    );
    expect(exposeCommand(state(user('reads', '1e1')), ' a "b" ')).toBe(
      'apogee expose nreads=10; object=Object; comment="a \\"b\\""'
    );
    expect(() => exposeCommand(state(user('reads', '1.5')), '')).toThrow();
  });
});

describe('exposure sequence', () => {
  async function run(
    fail: string | null,
    { dithering = true, cancel = false, valid = true } = {}
  ) {
    const sent: string[] = [];
    const messages: string[] = [];
    await runSequence({
      dither: () => (dithering ? 'dither' : null),
      expose: () => {
        if (!valid) throw new Error('Must specify number of reads');
        return 'expose';
      },
      send: (command): Promise<CommandResult> => {
        sent.push(command);
        return Promise.resolve({
          commandId: '1',
          succeeded: command !== fail,
          error: command === fail ? 'no' : null,
        });
      },
      isCancelled: () => cancel,
      onMessage: (message) => messages.push(message),
    });
    return { sent, last: messages.at(-1) };
  }

  it('dithers and exposes', async () => {
    expect((await run(null)).sent).toEqual(['dither', 'expose']);
    expect((await run(null, { dithering: false })).sent).toEqual(['expose']);
  });

  it('does not expose after a failure or a cancellation', async () => {
    expect(await run('dither')).toEqual({ sent: ['dither'], last: 'no' });
    expect((await run(null, { cancel: true })).sent).toEqual(['dither']);
    expect((await run(null, { valid: false })).sent).toEqual([]);
  });
});

describe('UTR reads', () => {
  const keyword = (name: string, ...values: unknown[]): Keyword => ({
    id: 1,
    date: 0,
    name: `apogee.${name}`,
    values,
    commander: null,
    code: 'i',
  });
  const read = (num: number) =>
    keyword('utrReadState', 'file', 'Reading', num, 10);

  it('ignores older reads until a new exposure', () => {
    let utr = [read(3), read(2)].reduce(utrReducer, initialUtrState);
    expect(utr.read?.readNum).toBe(3);

    utr = utrReducer(utr, keyword('exposureState', 'Stopping'));
    expect(utrReducer(utr, read(1)).read?.readNum).toBe(3);

    utr = utrReducer(utr, keyword('exposureState', 'Exposing'));
    expect(utrReducer(utr, read(1)).read?.readNum).toBe(1);
  });

  it('forgets an incomplete read', () => {
    const utr = [read(3), keyword('utrReadState', 'file')].reduce(
      utrReducer,
      initialUtrState
    );
    expect(utr.read).toBe(null);
  });
});
