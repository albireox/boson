/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: yao.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  canAbort,
  formatVolts,
  getAirPressure,
  getCameraState,
  getExposeCommand,
  getExposeProblem,
  getFan,
  getFanCommand,
  getLastNumber,
  getMechanism,
  getMechanismCommand,
  getMotors,
  getPowerState,
  getProblems,
  getReadings,
  isExposureActive,
  MECHANISMS,
} from './yao';

function keyword(values: unknown[], id = 1): Keyword {
  return {
    id,
    date: 1,
    name: '',
    values,
    commander: null,
    code: 'i',
  } as Keyword;
}

describe('cameras', () => {
  const getLabel = (...names: string[]) => getCameraState(keyword(names)).label;

  it('shows the most important state', () => {
    expect(getLabel('IDLE', 'POWERON')).toBe('Idle');
    expect(getLabel('EXPOSING', 'READOUT_PENDING', 'POWERON')).toBe('Exposing');
    expect(getLabel('READOUT_PENDING', 'READING')).toBe('Reading');
    expect(getLabel('IDLE', 'READOUT_PENDING')).toBe('Readout pending');
    expect(getLabel('IDLE', 'ERROR')).toBe('Error');
    expect(getLabel('UNKNOWN')).toBe('Unknown');
    expect(getCameraState(undefined).label).toBe('Unknown');
  });

  it('shows the power', () => {
    expect(getPowerState(keyword(['IDLE', 'POWERON'])).label).toBe('On');
    expect(getPowerState(keyword(['POWERBAD'])).severity).toBe('error');
    expect(getPowerState(keyword(['IDLE'])).label).toBe('Unknown');
  });

  it('gets the number of the last exposure', () => {
    const idle = keyword(['IDLE', 'POWERON']);
    const seen = keyword([11, 'arc']);
    expect(getLastNumber(keyword([10]), seen, undefined, idle)).toBe(11);
    expect(getLastNumber(keyword([12]), seen, undefined, idle)).toBe(12);
    // yao has just started.
    expect(
      getLastNumber(keyword([-1]), undefined, undefined, idle)
    ).toBeUndefined();

    // It has started, but it may not have been read.
    const next = keyword([13]);
    expect(getLastNumber(undefined, seen, next, idle)).toBe(11);
    const copy = { ...next, isCopy: true };
    expect(getLastNumber(undefined, seen, copy, idle)).toBe(13);
    const exposing = keyword(['EXPOSING', 'READOUT_PENDING']);
    expect(getLastNumber(undefined, seen, copy, exposing)).toBe(11);
  });

  it('knows if there is an exposure', () => {
    const get = (...names: string[]) => isExposureActive(keyword(names));
    expect(get('EXPOSING', 'READOUT_PENDING')).toBe(true);
    expect(get('READING')).toBe(true);
    expect(get('IDLE', 'READOUT_PENDING')).toBe(true);
    expect(get('IDLE', 'POWERON')).toBe(false);
    expect(isExposureActive(undefined)).toBe(false);
  });
});

describe('exposures', () => {
  it('creates the commands', () => {
    expect(getExposeCommand({ flavour: 'bias', count: 1 })).toBe(
      'yao expose --bias'
    );
    expect(getExposeCommand({ flavour: 'bias', count: 5 })).toBe(
      'yao expose --bias --count 5'
    );
    expect(getExposeCommand({ flavour: 'arc', time: 4.5, count: 1 })).toBe(
      'yao expose --arc 4.5'
    );
    expect(getExposeCommand({ flavour: 'flat', time: 10, count: 2 })).toBe(
      'yao expose --flat 10 --count 2'
    );
    expect(getExposeCommand({ flavour: 'dark', time: 900, count: 1 })).toBe(
      'yao expose --dark 900'
    );
    expect(getExposeCommand({ flavour: 'object', time: 900, count: 1 })).toBe(
      'yao expose --object 900'
    );
  });

  it('only exposes if the cameras are idle', () => {
    const get = (...names: string[]) => getExposeProblem(keyword(names));
    expect(get('IDLE', 'POWERON')).toBeUndefined();
    expect(getExposeProblem(undefined)).toBeDefined();
    for (const state of [
      'EXPOSING',
      'READING',
      'FETCHING',
      'FLUSHING',
      'READOUT_PENDING',
      'ERROR',
      'POWERBAD',
      'POWEROFF',
    ]) {
      expect(get('IDLE', state), state).toBeDefined();
    }
    expect(get('UNKNOWN')).toBeDefined();
  });

  it('only stops them before the readout', () => {
    const get = (...names: string[]) => canAbort(keyword(names));
    expect(get('EXPOSING', 'READOUT_PENDING', 'POWERON')).toBe(true);
    expect(get('READING', 'POWERON')).toBe(false);
    expect(get('IDLE', 'READOUT_PENDING')).toBe(false);
    expect(canAbort(undefined)).toBe(false);
  });
});

describe('specMech', () => {
  it('creates the commands', () => {
    expect(MECHANISMS.map((id) => getMechanismCommand(id, true))).toEqual([
      'yao mech open shutter',
      'yao mech open left',
      'yao mech open right',
    ]);
    expect(getMechanismCommand('left', false)).toBe('yao mech close left');
    expect(getFanCommand(true)).toBe('yao mech fan on');
    expect(getFanCommand(false)).toBe('yao mech fan off');
  });

  it('shows the mechanisms', () => {
    const get = (value: string) =>
      getMechanism('left', { 'yao.hartmann_left': keyword([value]) });
    expect(get('open')).toMatchObject({ text: 'Open', isOpen: true });
    expect(get('closed')).toMatchObject({ text: 'Closed', isOpen: false });
    expect(get('transiting')).toMatchObject({ text: 'Moving', tone: 'info' });
    expect(get('?')).toMatchObject({ tone: 'unknown', isOpen: undefined });
    expect(getMechanism('shutter', {}).text).toBe('Unknown');
  });

  it('shows the fan, the air, and the power supply', () => {
    expect(getFan(keyword(['on'])).isOn).toBe(true);
    expect(getFan(keyword(['off'])).isOn).toBe(false);
    expect(getFan(keyword(['?'])).isOn).toBeUndefined();
    expect(getAirPressure(keyword(['off'])).severity).toBe('error');
    expect(getAirPressure(keyword(['?'])).label).toBe('Unknown');
    expect(formatVolts(keyword([24.04]))).toBe('24.0 V');
    expect(formatVolts(keyword([-999]))).toBe('?');
  });
});

describe('collimator', () => {
  it('uses the last position', () => {
    const motor = keyword([1500, 0, 0, 'F'], 5);
    const get = (id: number) =>
      getMotors({
        'yao.motor_b': motor,
        'yao.motor_positions': keyword([1, 2, 3], id),
      }).map(({ position }) => position);
    expect(get(4)).toEqual([1, 1500, 3]);
    expect(get(6)).toEqual([1, 2, 3]);
  });

  it('shows the status', () => {
    const get = (...values: unknown[]) =>
      getMotors({ 'yao.motor_a': keyword(values) })[0];
    expect(get(1500, 0, 0, 'F').status.label).toBe('OK');
    expect(get(1500, 25, 80, 'F').status.label).toBe('Moving');
    expect(get(1500, 0, 0, 'T').status.severity).toBe('error');
    expect(get(-999, -999, -999, -999)).toMatchObject({
      position: undefined,
      status: { label: 'Unknown' },
    });
  });
});

describe('environment', () => {
  const alerts = {
    'yao.r2_ccd_temp_alert': keyword([0]),
    'yao.b2_ccd_temp_alert': keyword([0]),
    'yao.r2_ln2_temp_alert': keyword([0]),
    'yao.b2_ln2_temp_alert': keyword([0]),
  };

  it('finds the problems', () => {
    expect(getProblems(alerts)).toEqual([]);
    expect(getProblems({})).toBeUndefined();
    expect(getProblems({ 'yao.b2_ln2_temp_alert': keyword([1]) })).toEqual([
      'blue LN2 temperature',
    ]);
  });

  it('shows the values of each camera, red first', () => {
    const [ccd, , vacuum] = getReadings({
      ...alerts,
      'yao.b2_ccd_temp_alert': keyword([1]),
      'yao.sp2_mod2_tempa': keyword([-120.04]),
      'yao.sp2_mod11_tempa': keyword([-90]),
      'yao.vacuum_red_log10_pa': keyword([-999]),
    });
    expect(ccd.values).toMatchObject([
      { text: '-120.0', severity: 'normal' },
      { text: '-90.0', severity: 'error' },
    ]);
    expect(vacuum.values.map(({ text }) => text)).toEqual(['?', '?']);
  });
});
