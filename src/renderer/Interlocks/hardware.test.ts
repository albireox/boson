/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: hardware.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { getPath, Interlocks } from 'renderer/plc';
import { describe, expect, it } from 'vite-plus/test';
import {
  getHardware,
  getStopButtonStatus,
  getSummaryStatus,
  HARDWARE_BITS,
  STOP_BUTTONS,
  SUMMARIES,
} from './hardware';

const create = (bits: Record<string, boolean>) =>
  new Interlocks(new Map(Object.entries(bits)));

describe('stop buttons', () => {
  const [button] = STOP_BUTTONS;

  it('describes their state', () => {
    const get = (bits: Record<string, boolean>) =>
      getStopButtonStatus(create(bits), button).tone;
    expect(get({})).toBe('unknown');
    expect(get({ [button.name]: true })).toBe('success');
    expect(get({ [button.name]: false })).toBe('error');
    // The key must also be turned.
    expect(get({ [button.name]: false, [button.bypass]: true })).toBe('error');
    expect(
      get({
        [button.name]: false,
        [button.bypass]: true,
        e_stop_byp_sw: true,
      })
    ).toBe('warning');
  });

  it('has the bypass switch of each one', () => {
    for (const { name, bypass } of STOP_BUTTONS) {
      const bits = Object.fromEntries(
        STOP_BUTTONS.map((item) => [item.name, item.name !== name])
      );
      const interlocks = create({
        ...bits,
        [bypass]: true,
        e_stop_byp_sw: true,
      });
      expect(interlocks.getState('stop_buttons_out')).toBe(true);
      expect(create(bits).getState('stop_buttons_out')).not.toBe(true);
    }
  });
});

describe('getHardware', () => {
  it('uses both sensors of the brakes', () => {
    const get = (on: boolean, off: boolean) =>
      getHardware(create({ az_brake_en_stat: on, az_brake_dis_stat: off }))
        .azBrake.text;
    expect(get(true, false)).toBe('On');
    expect(get(false, true)).toBe('Off');
    expect(get(false, false)).toBe('Moving');
    expect(get(true, true)).toBe('Invalid');
  });

  it('describes the building', () => {
    const get = (clear: boolean, on: boolean, clearAz = clear) =>
      getHardware(
        create({
          bldg_clear_alt: clear,
          bldg_clear_az: clearAz,
          bldg_on_alt: on,
          bldg_on_az: on,
        })
      ).building.text;
    expect(get(true, false)).toBe('Clear');
    expect(get(false, true)).toBe('On the telescope');
    expect(get(false, false)).toBe('Not clear');
    expect(get(true, true)).toBe('Invalid');
    expect(get(true, false, false)).toBe('Only alt. clear');
    expect(get(false, false, true)).toBe('Only az. clear');
  });

  it('does not know anything without the MCP', () => {
    for (const { tone } of Object.values(getHardware(create({})))) {
      expect(tone).toBe('unknown');
    }
  });

  it('is used by the logic', () => {
    for (const name of [
      ...Object.values(HARDWARE_BITS),
      ...STOP_BUTTONS.map((button) => button.name),
    ]) {
      expect(getPath(name)).toBeDefined();
    }
  });
});

describe('getSummaryStatus', () => {
  it('only needs that the axes can move', () => {
    const [azimuth, , , instrument] = SUMMARIES;
    expect(getSummaryStatus(azimuth, false).tone).toBe('error');
    expect(getSummaryStatus(azimuth, true).tone).toBe('success');
    expect(getSummaryStatus(azimuth, undefined).tone).toBe('unknown');
    expect(getSummaryStatus(instrument, false).tone).toBe('off');
  });
});
