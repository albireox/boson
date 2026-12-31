/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: status.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getDescription, Interlocks } from 'renderer/plc';
import { describe, expect, it } from 'vite-plus/test';
import {
  describePetals,
  getAlive,
  getCounterweights,
  getEnclosure,
  getFiducialsVersion,
  getInstrument,
  getLamp,
  getPetals,
  getPetalsBlockedReason,
  getPetalsTone,
  getSemaphore,
  getStealWarnings,
  getWindscreen,
} from './status';

const keyword = (...values: unknown[]): Keyword => ({
  id: 1,
  date: 1000,
  name: 'mcp.test',
  values,
  commander: null,
  code: 'i',
});

describe('petals', () => {
  it('reads their state as numbers or text', () => {
    // Tron converts `01` to a number.
    const values = keyword(1, 10, 0, 11, '01', '10', '00', 'x');
    expect(getPetals(values, 1000)).toEqual([
      'closed',
      'open',
      'noSignal',
      'moving',
      'closed',
      'open',
      'noSignal',
      'unknown',
    ]);
    expect(new Set(getPetals(undefined, 1000))).toEqual(new Set(['unknown']));
  });

  it('describes them', () => {
    expect(
      describePetals(getPetals(keyword(1, 1, 1, 1, 1, 1, 1, 1), 1000))
    ).toBe('Closed');
    expect(
      describePetals(getPetals(keyword(10, 11, 11, 1, 1, 1, 1, 1), 1000))
    ).toBe('1 open, 2 moving, 5 closed');
    // After the emergency stops, from the logs of the MCP.
    const off = getPetals(keyword(0, 0, 0, 0, 0, 0, 0, 0), 1000);
    expect(describePetals(off)).toBe('No signal');
    expect(getPetalsTone(off, false)).toBe('warning');
  });

  it('knows if they take too long to move', () => {
    const values = keyword(11, 10, 10, 10, 10, 10, 10, 10);
    // The slowest one in the logs took 40 seconds.
    expect(getPetals(values, 1000 + 45_000)[0]).toBe('moving');
    const petals = getPetals(values, 1000 + 61_000);
    expect(describePetals(petals)).toBe('1 stuck, 7 open');
    expect(getPetalsTone(petals, true)).toBe('warning');
  });

  it('warns if they are not where they should', () => {
    const closed = getPetals(keyword(1, 1, 1, 1, 1, 1, 1, 1), 1000);
    const open = getPetals(keyword(10, 10, 10, 10, 10, 10, 10, 10), 1000);
    expect(getPetalsTone(closed, false)).toBe('off');
    expect(getPetalsTone(closed, undefined)).toBe('off');
    expect(getPetalsTone(closed, true)).toBe('warning');
    expect(getPetalsTone(open, true)).toBe('success');
    expect(getPetalsTone([...open.slice(1), 'closed'], true)).toBe('warning');
    expect(getPetalsTone([...open.slice(1), 'moving'], true)).toBe('info');
    expect(getPetalsTone([...open.slice(1), 'noSignal'], true)).toBe('warning');
    expect(getPetalsTone(getPetals(undefined, 1000), true)).toBe('unknown');
  });
});

describe('getLamp', () => {
  it('compares what is measured with what was commanded', () => {
    const lamp = getLamp('hgcd', {
      'mcp.HgCdLamp': keyword(1, 1, 0, 1),
      'mcp.HgCdLampCommandedOn': keyword(true),
    });
    expect(lamp).toMatchObject({ text: '3 of 4', tone: 'warning' });
    expect(lamp.tones).toEqual(['reading', 'reading', 'warning', 'reading']);
  });

  it('shows the lamps that are on or off', () => {
    const get = (state: number, commanded: boolean) =>
      getLamp('ff', {
        'mcp.ffLamp': keyword(state, state, state, state),
        'mcp.ffLampCommandedOn': keyword(commanded),
      });
    expect(get(1, true)).toMatchObject({ text: 'On', tone: 'reading' });
    expect(get(0, false)).toMatchObject({ text: 'Off', tone: 'off' });
    expect(get(0, true)).toMatchObject({ text: 'Off', tone: 'warning' });
  });

  it('uses what was commanded if there are no sensors', () => {
    expect(
      getLamp('uv', { 'mcp.UVLampCommandedOn': keyword(true) })
    ).toMatchObject({ isMeasured: false, text: 'On', tone: 'reading' });
    expect(getLamp('wht', {})).toMatchObject({
      text: 'Unknown',
      tone: 'unknown',
    });
  });
});

describe('other devices', () => {
  it('describes the instrument', () => {
    expect(getInstrument(keyword(0), keyword(true)).text).toBe('None');
    expect(getInstrument(keyword(10), keyword(true)).text).toBe('FPS');
    expect(getInstrument(keyword(3), keyword(true)).text).toBe('3');
    expect(getInstrument(keyword(19), keyword(true)).text).toBe(
      'Engineering camera'
    );
    expect(getInstrument(keyword(-1), undefined).severity).toBe('error');
    expect(getInstrument(keyword(3), keyword(false)).severity).toBe('error');
  });

  it('reads the version of the fiducials', () => {
    const version = keyword('v1_95');
    expect(getFiducialsVersion(version, keyword(true)).text).toBe('v1_95');
    expect(getFiducialsVersion(version, undefined).text).toBe('v1_95');
    expect(getFiducialsVersion(version, keyword(false)).severity).toBe(
      'warning'
    );
    expect(getFiducialsVersion(undefined, keyword(true)).text).toBe('Unknown');
  });

  it('describes the enclosure', () => {
    const get = (clear: boolean, on: boolean, clearAz = clear) =>
      getEnclosure(
        new Interlocks(
          new Map([
            ['bldg_clear_alt', clear],
            ['bldg_clear_az', clearAz],
            ['bldg_on_alt', on],
            ['bldg_on_az', on],
          ])
        )
      );
    expect(get(true, false)).toEqual({ text: 'Clear', severity: 'normal' });
    expect(get(false, true)).toEqual({
      text: 'Closed',
      severity: 'warning',
    });
    expect(get(true, false, false).severity).toBe('error');
    expect(getEnclosure(new Interlocks(new Map()))).toEqual({
      text: 'Unknown',
      severity: 'normal',
    });
  });

  it('explains why the petals cannot be opened', () => {
    const closed = getPetals(keyword(...Array(8).fill('01')), 1000);
    const get = (bits: Record<string, boolean>, petals = closed) =>
      getPetalsBlockedReason(
        petals,
        new Interlocks(new Map(Object.entries(bits)))
      );

    const blocked = {
      man_ff_scrn_opn_cmd: false,
      alt_position_gt_15_0: false,
      bldg_on_alt: false,
      bldg_clear_alt: true,
    };
    expect(get(blocked)).toBe(
      `The interlocks do not allow opening the petals: ${getDescription('alt_position_gt_15_0')}`
    );
    expect(get({ ...blocked, alt_position_gt_15_0: true })).toBeUndefined();
    // Not known.
    expect(get({})).toBeUndefined();
    expect(get(blocked, ['open', ...closed.slice(1)])).toBeUndefined();
    // The PLC does not say why.
    expect(
      get({ ff_screen_open_ok: false, man_ff_scrn_opn_cmd: false })
    ).toMatch(/^The interlocks do not allow opening the petals/);
  });

  it('knows if the semaphore can be given', () => {
    const get = (...values: unknown[]) => getSemaphore(keyword(...values));
    expect(get('TCC:0:0').giveBlockedReason).toMatch(/TCC/);
    expect(get('None:0:0').giveBlockedReason).toMatch(/Nobody/);
    expect(get('hub:HUB:5000')).toEqual({
      owner: 'hub:HUB:5000',
      giveBlockedReason: undefined,
    });
    // Not known.
    expect(getSemaphore(undefined).giveBlockedReason).toBeUndefined();
    expect(get().owner).toBeUndefined();
  });

  it('warns before stealing the semaphore', () => {
    const get = (owner: string, state: string, active = false) =>
      getStealWarnings(
        {
          'mcp.semaphoreOwner': keyword(owner),
          'tcc.AxisCmdState': keyword(state, 'Halted', 'Halted'),
        },
        active,
        active
      );
    expect(get('TCC:0:0', 'Halted')).toEqual([]);
    expect(get('someone:OP:1', 'Tracking', true)).toEqual([
      'The semaphore is owned by someone:OP:1.',
      'The TCC is moving the telescope.',
      'A spectrograph is exposing.',
      'The guider is running.',
    ]);
    expect(getStealWarnings({}, false, false)).toEqual([]);
  });

  it('describes the windscreen', () => {
    const get = (cw?: boolean, ccw?: boolean) =>
      getWindscreen([
        { side: 'CW', isTouched: cw },
        { side: 'CCW', isTouched: ccw },
      ]).text;
    expect(get(false, false)).toBe('Clear');
    expect(get(true, false)).toBe('Touched, CW');
    expect(get(true, true)).toBe('Touched, CW and CCW');
    expect(get(undefined, true)).toBe('Touched, CCW');
    expect(get(undefined, false)).toBe('Unknown');
  });

  it('describes the counterweights', () => {
    const [first, second, third, fourth] = getCounterweights({
      'mcp.cwPositions': keyword(300, 10, 990),
      'mcp.cwStatus': keyword('..', 'L.', '.U'),
    });
    expect(first).toMatchObject({ id: 1, position: 300, tone: 'success' });
    expect(second.text).toBe('Lower limit');
    expect(third.text).toBe('Upper limit');
    expect(fourth.tone).toBe('unknown');
  });

  it('knows if the MCP is running', () => {
    expect(getAlive(keyword(1), 61_000, true).text).toBe('Running');
    expect(getAlive(keyword(1), 200_000, true).severity).toBe('error');
    expect(getAlive(keyword(1), 61_000, false).text).toBe('Unknown');
    expect(getAlive({ ...keyword(1), isCopy: true }, 61_000, true).text).toBe(
      'Unknown'
    );
  });
});
