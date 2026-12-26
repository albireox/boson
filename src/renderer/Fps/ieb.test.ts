/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ieb.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { formatTime } from './format';
import {
  getActiveAlerts,
  getPowerTone,
  getSensors,
  getSensorsNote,
} from './ieb';

function keyword(values: unknown[]): Keyword {
  return { id: 1, date: 1, name: 'x.y', values, commander: null, code: 'i' };
}

describe('IEB', () => {
  it('reads the sensors', () => {
    // The value of each one is its index.
    const temperature = keyword([...Array(13).keys()]);
    const get = (keywords: Parameters<typeof getSensors>[0]) =>
      Object.fromEntries(
        getSensors(keywords).map(({ name, value, tone }) => [
          name,
          [value, tone],
        ])
      );

    const sensors = get({
      'jaeger.temperature': temperature,
      'jaeger.flow': keyword([0.05, 2]),
    });
    // T1, T3, RTD1 to RTD12, without RTD5.
    expect(sensors.T3).toEqual([1, 'success']);
    expect(sensors.RTD1).toEqual([2, 'success']);
    expect(sensors.RTD2).toEqual([3, 'success']);
    expect(sensors.RTD8).toEqual([8, 'success']);
    expect(sensors.RTD10).toEqual([10, 'success']);
    expect(sensors.FLOW1).toEqual([0.05, 'error']);
    expect(sensors.RH1).toEqual([undefined, 'unknown']);

    const hot = get({ 'jaeger.temperature': keyword(Array(13).fill(41)) });
    expect(hot.RTD1).toEqual([41, 'error']);
    expect(hot.RTD8).toEqual([41, 'warning']);
    expect(hot.RTD2).toEqual([41, 'success']);
    expect(get({ 'jaeger.humidity': keyword([90, 85]) }).RH3[1]).toBe(
      'success'
    );
    expect(get({ 'jaeger.humidity': keyword([90, 86]) }).RH3[1]).toBe(
      'warning'
    );
  });

  it('tells when the values were sent', () => {
    const sent = keyword([20]);
    const copy = { ...sent, isCopy: true };
    expect(getSensorsNote(undefined, false)).toBeUndefined();
    expect(getSensorsNote(sent, true)).toBe(formatTime(sent.date));
    expect(getSensorsNote(copy, true)).toBe('Time unknown');
    expect(getSensorsNote(sent, false)).toBe('Not current');
    expect(getSensorsNote(copy, false)).toBe('Not current');
  });

  it('uses the alerts if the values are old', () => {
    const get = (alerts: Record<string, Keyword>) => {
      const temperature = keyword(Array(13).fill(20));
      const sensors = getSensors({
        'jaeger.temperature': temperature,
        ...alerts,
      });
      return ['RTD8', 'RTD1'].map(
        (name) => sensors.find((sensor) => sensor.name === name)?.tone
      );
    };
    const on = keyword([1]);
    expect(get({})).toEqual(['success', 'success']);
    expect(get({ 'jaeger.alert_robot_temp_warning': on })).toEqual([
      'warning',
      'success',
    ]);
    expect(
      get({
        'jaeger.alert_ieb_temp_warning': on,
        'jaeger.alert_ieb_temp_critical': on,
      })
    ).toEqual(['success', 'error']);
    expect(get({ 'jaeger.alert_ieb_temp_critical': keyword([0]) })[1]).toBe(
      'success'
    );
  });

  it('does not repeat the warning of a critical alert', () => {
    const alerts = getActiveAlerts({
      'jaeger.alert_gfa_temp_warning': keyword([1]),
      'jaeger.alert_gfa_temp_critical': keyword([1]),
      'jaeger.alert_ieb_temp_warning': keyword([1]),
    });
    expect(alerts.map(({ label }) => label)).toEqual([
      'GFA too hot',
      'IEB hot',
    ]);
  });

  it('reads the power', () => {
    const power = keyword([true, false]);
    expect(getPowerTone(power, 1)).toBe('success');
    expect(getPowerTone(power, 2)).toBe('off');
    expect(getPowerTone(power, 3)).toBe('unknown');
    expect(getPowerTone(undefined, 1)).toBe('unknown');
  });

  it('lists the active alerts', () => {
    const alerts = getActiveAlerts({
      'jaeger.alert_dew_point': keyword([1]),
      'jaeger.alert_fps_flow': keyword([1]),
      'jaeger.alert_chiller_fault': keyword([0]),
      'jaeger.alert_ieb_temp_warning': keyword([]),
    });
    expect(alerts.map(({ label }) => label)).toEqual([
      'Low FPS flow',
      'Close to dew point',
    ]);
  });
});
