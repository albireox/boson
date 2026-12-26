/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: status.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import {
  getCalBoxSummary,
  getCollimatorState,
  isColdShutterOpen,
  getDitherPosition,
  getDitherState,
  isApogeeExposing,
  getShutterSummary,
  getSourceNames,
  getSourceStates,
} from './status';

describe('status', () => {
  it('describes the dither', () => {
    expect(getDitherPosition([12.994, 'A'], [true]).text).toBe(
      'A = 12.99 pixels'
    );
    expect(getDitherPosition([12, '?'], [true]).text).toBe('12.00 pixels');
    expect(getDitherPosition([12, 'A'], [false]).text).toBe('');
    expect(getDitherState([false], undefined).text).toBe('Off');
    expect(getDitherState([true], undefined).text).toBe('');
    expect(getDitherState([true], [true, false]).text).toBe('Limits 1 0');
  });

  it('describes the collimator', () => {
    const off = [false, false, false, false, false, false];
    expect(getCollimatorState([true], off).text).toBe('OK');
    expect(getCollimatorState([true], undefined).text).toBe(
      'Limits ? ? ? ? ? ?'
    );
    expect(getCollimatorState([false], off).text).toBe('Off');
  });

  it('knows whether the cold shutter is open', () => {
    expect(isColdShutterOpen([true, false])).toBe(true);
    expect(isColdShutterOpen([false, true])).toBe(false);
    expect(isColdShutterOpen([true, true])).toBe(null);
    expect(isColdShutterOpen(undefined)).toBe(null);
  });

  it('summarises the shutter and the LEDs', () => {
    const summary = (leds: unknown[], cold = true) =>
      getShutterSummary([true], [false, true], leds, cold);
    expect(summary([0])).toEqual({
      text: 'Closed; LEDs all off',
      severity: 'normal',
    });
    expect(summary([5]).text).toBe('Closed; LEDs 1 3 ON');
    expect(summary([15]).text).toBe('Closed; LEDs ALL ON');
    expect(summary([2], false).text).toBe('Open; LED 2 ON');
    expect(getShutterSummary([true], [true, true], [0], true).severity).toBe(
      'error'
    );
    expect(getShutterSummary([false], [], [], true).text).toBe('Off');
  });

  it('summarises the calibration box', () => {
    const names = ['ThArNe', 'UNe'];
    expect(getCalBoxSummary([true], [false], names, [false, true])).toEqual({
      text: 'Closed; UNe ON',
      severity: 'warning',
    });
    expect(getCalBoxSummary([true], [true], names, [false]).text).toBe(
      'Open; Sources unknown'
    );
    expect(getCalBoxSummary([false], [], [], []).severity).toBe('error');
    expect(getCalBoxSummary(undefined, [], [], []).severity).toBe('warning');
    expect(getSourceNames(['a', null])).toBe(null);
    expect(getSourceStates(names, [true])).toEqual([null, null]);
  });

  it('knows when APOGEE is exposing', () => {
    expect(isApogeeExposing(['Exposing'])).toBe(true);
    expect(isApogeeExposing(['Stopping'])).toBe(false);
    expect(isApogeeExposing(undefined)).toBe(false);
  });
});
