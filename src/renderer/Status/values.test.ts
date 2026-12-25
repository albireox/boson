/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: values.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  NA,
  describeStatusWord,
  getAxes,
  getAxisOffsets,
  getNetPosition,
  getOffsets,
  getPointing,
  getSlew,
  getSlewProgress,
  parseStatusWord,
} from './values';

function keywords(values: Record<string, unknown[]>) {
  return Object.fromEntries(
    Object.entries(values).map(([name, list]) => [
      `tcc.${name}`,
      { id: 1, date: 0, name, values: list, commander: null, code: 'i' },
    ])
  ) as Record<string, Keyword>;
}

describe('net position', () => {
  it('uses hours only for right ascension', () => {
    const position = [83.633, 0, 0, 22.0145, 0, 0];
    expect(
      getNetPosition(keywords({ ObjSys: ['ICRS'], ObjNetPos: position }))
    ).toMatchObject({
      pos1: '05:34:31.92',
      pos1Unit: 'hms',
      system: 'ICRS',
    });
    expect(
      getNetPosition(keywords({ ObjSys: ['Mount'], ObjNetPos: position }))
    ).toMatchObject({ pos1: '83:37:58.80', labels: ['Az', 'Alt'] });
  });

  it('accepts missing values', () => {
    expect(getNetPosition({})).toMatchObject({ pos1: NA, name: NA });
    expect(getNetPosition(keywords({ ObjSys: [null] }))).toMatchObject({
      system: 'None',
      labels: ['', ''],
    });
  });
});

describe('coordinate system', () => {
  const getSystem = (...values: unknown[]) =>
    getNetPosition(keywords({ ObjSys: values })).system;

  it('has the equinox', () => {
    expect(getSystem('FK5', 2000)).toBe('FK5 J2000.0');
    expect(getSystem('FK4', 1950)).toBe('FK4 B1950.0');
    expect(getSystem('ICRS', 0)).toBe('ICRS');
    expect(getSystem('Obs', 0)).toBe('Obs');
  });

  it('has the angle of the rotator', () => {
    expect(
      getNetPosition(keywords({ RotPos: [12.3456, 0, 1], RotType: ['Obj'] }))
    ).toMatchObject({ rotator: '12.35', rotatorType: 'Obj' });
  });
});

describe('offsets', () => {
  const values = { ObjArcOff: [0.01, 0, 0, 0.02, 0, 0] };

  it('rotates the offset', () => {
    const offsets = getOffsets(keywords({ ...values, ObjInstAng: [90] }));
    expect(offsets.object).toEqual({ x: '00:00:36.00', y: '00:01:12.00' });
    expect(offsets.rotated.x.startsWith('-00:01:')).toBe(true);
  });

  it('does not rotate without the angle', () => {
    expect(
      getOffsets(keywords({ ...values, ObjInstAng: [null] })).rotated
    ).toEqual({ x: NA, y: NA });
  });

  it('gets the positions of the boresight', () => {
    const boresight = keywords({ Boresight: [0.01, 9, 1, -0.02, 9, 1] });
    expect(getOffsets(boresight).boresight).toEqual({
      x: '00:00:36.00',
      y: '-00:01:12.00',
    });
  });

  it('takes one of every three values of the axis offsets', () => {
    const offset = keywords({ GuideOff: [1, 0, 0, 2, 0, 0, null, 0, 0] });
    expect(getAxisOffsets(offset['tcc.GuideOff'])).toEqual([
      '01:00:00.00',
      '02:00:00.00',
      NA,
    ]);
  });
});

describe('axes', () => {
  it('reads status words as numbers or hexadecimal', () => {
    expect(parseStatusWord('0x2000')).toBe(8192);
    expect(parseStatusWord(8192)).toBe(8192);
    expect(parseStatusWord(-1)).toBeUndefined();
    expect(parseStatusWord(null)).toBeUndefined();
  });

  it('describes the bits, with errors over warnings', () => {
    expect(describeStatusWord(8192 + 1)).toEqual({
      text: 'Stop button, Motor control buffer empty',
      severity: 'error',
    });
    expect(describeStatusWord(1).severity).toBe('warning');
    expect(describeStatusWord(0)).toEqual({ text: '', severity: 'normal' });
  });

  it('shows each axis', () => {
    const [az, alt] = getAxes(
      keywords({
        AxePos: [121.04, null, 3],
        TCCPos: [121, null, null],
        AxisCmdState: ['Tracking', 'Halted', 'Slewing'],
        AzStat: [0, 0, 0, '0x40'],
      })
    );
    expect(az).toMatchObject({ position: '121.0', target: '121.0' });
    expect(az.status.severity).toBe('error');
    expect(alt).toMatchObject({
      position: NA,
      target: '',
      stateSeverity: 'error',
      status: { text: NA },
    });
  });

  it('tells if a controller does not respond', () => {
    const [az, , rot] = getAxes(
      keywords({
        AxisCmdState: ['Tracking', 'Tracking', 'NotAvailable'],
        AxisErrCode: ['OK', 'OK', 'NotAvailable'],
        AzStat: [null, null, null, null],
        RotStat: [null, null, null, null],
      })
    );
    expect(az.status).toEqual({ text: 'Not responding', severity: 'error' });
    expect(rot).toMatchObject({
      stateSeverity: 'normal',
      errorCode: '',
      status: { text: '' },
    });
  });
});

describe('pointing', () => {
  it('does not compute anything without the position', () => {
    expect(getPointing({}, 'APO')).toMatchObject({
      hourAngle: NA,
      airmass: NA,
      zenithDistance: NA,
    });
  });

  it('gets the hour angle at each observatory', () => {
    const [ha] = Object.values(keywords({ tccHA: [-15.5] }));
    const values = {
      ...keywords({ AxePos: [121, 35, 0] }),
      'lcotcc.tccHA': ha,
    };
    expect(getPointing(values, 'APO').hourAngle).toMatch(/^-04:40:30/);
    expect(getPointing(values, 'LCO').hourAngle).toBe('-01:02:00');
    expect(getPointing({}, 'LCO').hourAngle).toBe(NA);
  });

  it('computes the values', () => {
    expect(
      getPointing(
        keywords({ AxePos: [121, 45, 0], ScaleFac: [1.000012] }),
        'APO'
      )
    ).toMatchObject({
      airmass: '1.413',
      zenithDistance: '45.0',
      scale: '12.0',
    });
  });
});

describe('slew', () => {
  it('is shown while an axis slews', () => {
    const values = { AxisCmdState: ['Slewing', 'Tracking', 'Tracking'] };
    const slew = keywords({ ...values, SlewDuration: [20] });
    expect(getSlew(slew)).toEqual({ visible: true, start: 0, duration: 20 });

    const end = { ...slew['tcc.SlewDuration'], values: [], date: 5 };
    expect(getSlew({ ...slew, 'tcc.SlewEnd': end }).visible).toBe(false);

    const next = { ...slew['tcc.SlewDuration'], date: 9 };
    expect(
      getSlew({ ...slew, 'tcc.SlewEnd': end, 'tcc.SlewDuration': next })
    ).toMatchObject({ visible: true, start: 9 });

    const copy = { ...slew['tcc.SlewDuration'], isCopy: true };
    expect(getSlew({ ...slew, 'tcc.SlewDuration': copy }).visible).toBe(false);
  });

  it('is not shown if the duration is not known', () => {
    const values = { AxisCmdState: ['Slewing', 'Slewing', 'Tracking'] };
    expect(getSlew(keywords(values)).visible).toBe(false);
  });

  it('computes the progress', () => {
    expect(getSlewProgress(5, 20)).toEqual({ percent: 25, remaining: 15 });
    expect(getSlewProgress(30, 20)).toEqual({ percent: 100, remaining: 0 });
    expect(getSlewProgress(1, 0)).toEqual({ percent: 0, remaining: 0 });
  });
});
