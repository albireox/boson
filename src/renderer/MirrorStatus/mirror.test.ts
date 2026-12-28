/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: mirror.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  formatValues,
  getActuatorStatus,
  getController,
  getMirrorState,
} from './mirror';

const keyword = (values: unknown[]): Keyword => ({
  id: 1,
  date: 0,
  name: 'tcc.PrimState',
  values,
  commander: null,
  code: 'i',
});

describe('values', () => {
  it('keeps the positions of missing values', () => {
    expect(formatValues(keyword([1.234, null, 3, 4, 5]), 5, 2)).toEqual([
      '1.23',
      '?',
      '3.00',
      '4.00',
      '5.00',
    ]);
    expect(formatValues(keyword([1.6, 2, 3, 4, 5]), 5, 0)[0]).toBe('2');
  });

  it('separates the thousands', () => {
    const values = keyword([-12345678, 1234.4, 999, -0.3, null]);
    expect(formatValues(values, 5, 0, true)).toEqual([
      '-12,345,678',
      '1,234',
      '999',
      '0',
      '?',
    ]);
    expect(formatValues(keyword([-1234.567, 8]), 2, 2, true)).toEqual([
      '-1,234.57',
      '8.00',
    ]);
    expect(formatValues(keyword([-1234.567]), 1, 2)).toEqual(['-1234.57']);
  });

  it('is not known if the keyword is missing or incomplete', () => {
    expect(formatValues(undefined, 2, 0)).toEqual(['?', '?']);
    expect(formatValues(keyword([1]), 2, 0)).toEqual(['?', '?']);
  });
});

describe('actuators', () => {
  const getTexts = (values: unknown[], length = values.length) =>
    getActuatorStatus(keyword(values), length).map(({ text }) => text);

  it('is fine after a move, or while moving', () => {
    // It stopped at its position or by a command, the motor is on, or it is moving, when
    // it does not matter whether it is on a full step.
    expect(getTexts([1, 4, 0x2004, 0x8000, 0x18000])).toEqual(
      Array(5).fill('OK')
    );
  });

  it('shows the worst problem', () => {
    const status = getActuatorStatus(
      // The reverse switch is also the home one.
      keyword([0x603, 0x802, 0xc04, 0x20001, 0x40001, 0x10001]),
      6
    );
    expect(status.map(({ text, severity }) => [text, severity])).toEqual([
      ['Rev limit', 'error'],
      ['Fwd limit', 'error'],
      ['Limits', 'error'],
      ['Amp fault', 'error'],
      ['Amp fault', 'error'],
      ['Not on step', 'warning'],
    ]);
    // An example in the documentation of the controllers.
    expect(getActuatorStatus(keyword([331268]), 1)).toEqual([
      {
        text: 'Amp fault+2',
        severity: 'error',
        problems: [
          'Amplifier fault',
          'Both limit switches pressed, or disconnected',
          'Motor not on a full step',
        ],
      },
    ]);
  });

  it('is not known if the word is missing or not valid', () => {
    expect(getTexts([4, null, NaN, -1, 'a'])).toEqual([
      'OK',
      '?',
      '?',
      '?',
      '?',
    ]);
    expect(getTexts([4, 4], 5)).toEqual(Array(5).fill('?'));
    expect(getActuatorStatus(undefined, 1)[0].text).toBe('?');
  });
});

describe('controllers', () => {
  const states = keyword(['Connected', 'Disconnected', 'NotAvailable']);

  it('knows if they are connected', () => {
    expect(getController(states, 'M1', true)).toEqual({
      text: 'Connected',
      severity: 'normal',
      isDisconnected: false,
    });
    expect(getController(states, 'M2', true)).toEqual({
      text: 'Disconnected',
      severity: 'error',
      isDisconnected: true,
    });
    expect(getController(keyword(['Connecting']), 'M1', true)).toMatchObject({
      severity: 'warning',
      isDisconnected: true,
    });
  });

  it('does not say that they are disconnected if it is not known', () => {
    for (const controller of [
      getController(undefined, 'M1', false),
      getController(keyword([]), 'M2', true),
      getController(states, 'M2', false),
    ]) {
      expect(controller).toMatchObject({
        severity: 'normal',
        isDisconnected: false,
      });
    }
  });
});

describe('mirror state', () => {
  it('computes the progress from the time', () => {
    const state = keyword(['Moving', 1, 2, 2.5, 10]);
    expect(getMirrorState(state, true)).toMatchObject({
      text: 'Moving',
      color: 'warning',
      active: true,
      percent: 75,
      iterations: '1/2',
      remaining: '2 s',
    });
  });

  it('uses the iterations if there is no time', () => {
    for (const time of [0, null, NaN]) {
      const state = keyword(['Homing', 1, 4, time, time]);
      expect(getMirrorState(state, true)).toMatchObject({
        percent: 25,
        remaining: '?',
      });
    }
  });

  it('does not have a time or colour if it is done', () => {
    expect(getMirrorState(keyword(['Done', 0, 1, 0, 0]), true)).toMatchObject({
      text: 'Done',
      color: undefined,
      active: false,
      iterations: '0/1',
      remaining: '-',
    });
    const state = keyword(['Done', 0, 0, 0, 0]);
    expect(getMirrorState(state, true).iterations).toBe('-');
  });

  it('shows the problems', () => {
    const failed = keyword(['Failed', 2, 2, 0, 0]);
    expect(getMirrorState(failed, true).color).toBe('error');
    const notHomed = keyword(['NotHomed', 0, 0, 0, 0]);
    expect(getMirrorState(notHomed, true)).toMatchObject({
      text: 'Not homed',
      color: 'error',
    });
  });

  it('is neutral if it is not current', () => {
    const state = keyword(['Moving', 1, 2, 2.5, 10]);
    expect(getMirrorState(state, false)).toMatchObject({
      text: 'Moving',
      color: undefined,
      active: false,
      remaining: '?',
    });
  });

  it('accepts a missing keyword', () => {
    expect(getMirrorState(undefined, false)).toMatchObject({
      text: 'Unknown',
      color: undefined,
      active: false,
      iterations: '?',
      remaining: '?',
    });
  });
});
