/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: telemetry.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import { formatSignificant, getTelemetry } from './telemetry';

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

  it('accepts the values sent by Tron', () => {
    const values = {
      'apogee.vacuumAlarm': [0],
      'apogee.ln2Alarm': [0],
      'apogee.arrayPower': ['on'],
      'apogee.tempNames': ['a', 'b'],
      'apogee.temps': [77, 78],
      'apogee.tempAlarms': [0, 0],
      'apogee.tempThresholds': [80, 80],
    };
    expect(getTelemetry(values).summary).toBe('OK');
    for (const alarm of [
      { 'apogee.vacuumAlarm': [1] },
      { 'apogee.ln2Alarm': [1] },
      { 'apogee.tempAlarms': [0, 1] },
    ]) {
      expect(getTelemetry({ ...values, ...alarm }).summary).toBe('Bad');
    }
    expect(
      getTelemetry({ ...values, 'apogee.arrayPower': ['off'] }).summary
    ).toBe('Warning');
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
      'Unknown'
    );
    expect(getTelemetry({}).summary).toBe('Unknown');

    // This is its normal value, but it has to be received.
    for (const power of ['?', null]) {
      expect(
        getTelemetry({ ...values, 'apogee.arrayPower': [power] }).summary
      ).toBe('OK');
    }
    for (const power of [[], undefined]) {
      expect(
        getTelemetry({ ...values, 'apogee.arrayPower': power }).summary
      ).toBe('Unknown');
    }
  });
});
