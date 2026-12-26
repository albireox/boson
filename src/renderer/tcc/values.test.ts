/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: values.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import type { AngleFormat } from './format';
import {
  NO_VALUE,
  NOT_KNOWN,
  describeStatusWord,
  getAxes,
  getAxisOffsets,
  getErrorColor,
  getNetPosition,
  getOffsets,
  getPointing,
  getSlew,
  getSlewProgress,
  getStateColor,
} from './values';

const SEXAGESIMAL: AngleFormat = { raUnits: 'hours', style: 'sexagesimal' };
const DECIMAL: AngleFormat = { raUnits: 'degrees', style: 'decimal' };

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
      getNetPosition(
        keywords({ ObjSys: ['ICRS'], ObjNetPos: position }),
        SEXAGESIMAL
      )
    ).toMatchObject({
      pos1: { value: '05:34:31.92', unit: 'hms' },
      pos2: { value: '22:00:52.20', unit: `°′″` },
      system: 'ICRS',
    });
    expect(
      getNetPosition(
        keywords({ ObjSys: ['Mount'], ObjNetPos: position }),
        SEXAGESIMAL
      )
    ).toMatchObject({ pos1: { value: '83:37:58.80' }, labels: ['Az', 'Alt'] });
  });

  it('uses the format chosen by the user', () => {
    const values = keywords({
      ObjSys: ['ICRS'],
      ObjNetPos: [83.633, 0, 0, 22.0145, 0, 0],
    });
    expect(getNetPosition(values, DECIMAL)).toMatchObject({
      pos1: { value: '83.63300', unit: '°' },
      pos2: { value: '22.01450', unit: '°' },
    });
  });

  it('accepts missing values', () => {
    expect(getNetPosition({}, DECIMAL)).toMatchObject({
      pos1: { value: NOT_KNOWN, unit: '', text: NOT_KNOWN },
      name: NOT_KNOWN,
    });
    expect(
      getNetPosition(keywords({ ObjSys: [null] }), SEXAGESIMAL)
    ).toMatchObject({
      system: 'None',
      labels: ['', ''],
    });
  });
});

describe('coordinate system', () => {
  const getSystem = (...values: unknown[]) =>
    getNetPosition(keywords({ ObjSys: values }), SEXAGESIMAL).system;

  it('has the equinox', () => {
    expect(getSystem('FK5', 2000)).toBe('FK5 J2000.0');
    expect(getSystem('FK4', 1950)).toBe('FK4 B1950.0');
    expect(getSystem('ICRS', 0)).toBe('ICRS');
    expect(getSystem('Obs', 0)).toBe('Obs');
  });

  it('has the angle of the rotator', () => {
    expect(
      getNetPosition(
        keywords({ RotPos: [12.3456, 0, 1], RotType: ['Obj'] }),
        SEXAGESIMAL
      )
    ).toMatchObject({ rotator: '12.35', rotatorType: 'Obj' });
  });
});

describe('offsets', () => {
  const values = { ObjArcOff: [0.01, 0, 0, 0.02, 0, 0] };

  it('rotates the offset', () => {
    const offsets = getOffsets(
      keywords({ ...values, ObjInstAng: [90] }),
      SEXAGESIMAL
    );
    expect(offsets.object).toEqual({ x: '00:00:36.00', y: '00:01:12.00' });
    expect(offsets.rotated.x.startsWith('-00:01:')).toBe(true);
  });

  it('does not rotate without the angle', () => {
    expect(
      getOffsets(keywords({ ...values, ObjInstAng: [null] }), SEXAGESIMAL)
        .rotated
    ).toEqual({ x: NOT_KNOWN, y: NOT_KNOWN });
  });

  it('gets the positions of the boresight', () => {
    const boresight = keywords({ Boresight: [0.01, 9, 1, -0.02, 9, 1] });
    expect(getOffsets(boresight, SEXAGESIMAL).boresight).toEqual({
      x: '00:00:36.00',
      y: '-00:01:12.00',
    });
  });

  it('takes one of every three values of the axis offsets', () => {
    const offset = keywords({ GuideOff: [1, 0, 0, 2, 0, 0, null, 0, 0] });
    expect(getAxisOffsets(offset['tcc.GuideOff'], SEXAGESIMAL)).toEqual([
      '01:00:00.00',
      '02:00:00.00',
      NOT_KNOWN,
    ]);
  });

  it('can be decimal, always in degrees', () => {
    const offset = keywords({ ...values, GuideOff: [1, 0, 0, -2, 0, 0] });
    expect(getOffsets(offset, DECIMAL).object).toEqual({
      x: '0.01000',
      y: '0.02000',
    });
    expect(getAxisOffsets(offset['tcc.GuideOff'], DECIMAL)).toEqual([
      '1.00000',
      '-2.00000',
      NOT_KNOWN,
    ]);
  });
});

describe('axes', () => {
  it('describes the bits, with errors over warnings', () => {
    expect(describeStatusWord(8192 + 1)).toEqual({
      text: 'Stop button, Motor control buffer empty',
      severity: 'error',
    });
    expect(describeStatusWord(1).severity).toBe('warning');
    expect(describeStatusWord(0)).toEqual({ text: 'OK', severity: 'normal' });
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
      position: NOT_KNOWN,
      target: NO_VALUE,
      stateColor: 'error',
      status: { text: 'Unknown' },
    });
  });

  it.each([
    ['Tracking', 'success'],
    ['Slewing', 'warning'],
    ['Drifting', 'warning'],
    ['Halted', 'error'],
    ['NotAvailable', undefined],
    ['Unknown', undefined],
  ])('has a colour for the state %s', (state, color) => {
    expect(getStateColor(state)).toBe(color);
  });

  it.each([
    ['OK', 'success'],
    ['HaltRequested', undefined],
    ['NotAvailable', undefined],
    [NOT_KNOWN, undefined],
    [NO_VALUE, undefined],
    ['MaxPos', 'error'],
  ])('has a colour for the error code %s', (code, color) => {
    expect(getErrorColor(code)).toBe(color);
  });

  it('separates the words of a requested halt', () => {
    const [az, alt] = getAxes(
      keywords({
        AxisCmdState: ['Halted', 'Halted', 'Halted'],
        AxisErrCode: ['HaltRequested', 'MaxPos', 'OK'],
      })
    );
    expect(az).toMatchObject({
      errorText: 'Halt requested',
      errorColor: undefined,
    });
    expect(alt).toMatchObject({ errorText: 'MaxPos', errorColor: 'error' });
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
      stateColor: undefined,
      position: NO_VALUE,
      target: NOT_KNOWN,
      errorText: NO_VALUE,
      status: { text: NO_VALUE },
    });
  });
});

describe('pointing', () => {
  it('does not compute anything without the position', () => {
    expect(getPointing({}, 'APO')).toMatchObject({
      hourAngle: NOT_KNOWN,
      airmass: NOT_KNOWN,
      zenithDistance: NOT_KNOWN,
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
    expect(getPointing({}, 'LCO').hourAngle).toBe(NOT_KNOWN);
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
