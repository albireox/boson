/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: fvc.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { type CameraKeywords, MAX_STATUS_AGE } from './cameras';
import { getFvc } from './fvc';
import type { Keywords } from './ieb';

const NOW = 10_000_000;

function keyword(values: unknown[], date = NOW): Keyword {
  return { id: 1, date, name: 'x.y', values, commander: null, code: 'i' };
}

/** The values after the first two that are not used are zeros. */
function status(ccd: number, base: number, date = NOW) {
  const unused: number[] = Array(14).fill(0);
  return keyword(['fvc', 'fvc1n', ...unused, ccd, base, 0, 40], date);
}

function node(ping: boolean, docker: boolean, date = NOW) {
  return keyword(['fvc', 'sdss-fvc', 'tcp://a', ping, docker], date);
}

function get(keywords: Partial<CameraKeywords>, jaeger: Keywords = {}) {
  const all = { statuses: [], exposures: [], nodes: [], ...keywords };
  return getFvc(all, jaeger, NOW);
}

describe('FVC', () => {
  it('reads the status', () => {
    const other = keyword(['gfa1', 'gfa1n']);
    const power = {
      'jaeger.fvc_power_camera': keyword([true]),
      'jaeger.fvc_power_nuc': keyword([true]),
    };
    expect(get({ statuses: [other, status(-10, 20)] }, power)).toMatchObject({
      tone: 'success',
      text: 'Ready',
      summary: '-10.0°C',
      ccdTemperature: -10,
      baseTemperature: 20,
      coolerPower: 40,
      power: true,
      computerPower: true,
    });
    expect(get({ statuses: [other] }).tone).toBe('unknown');
  });

  it('does not use the limits of the guide cameras', () => {
    expect(get({ statuses: [status(-10, 40)] })).toMatchObject({
      tone: 'success',
      baseTone: 'success',
    });
  });

  it('shows the exposures', () => {
    const expose = (state: string) =>
      get({
        statuses: [status(-10, 20)],
        exposures: [keyword(['fvc', 'fvc1n', state, 'object', 5, 5, 1, 1])],
      });
    expect(expose('integrating')).toMatchObject({
      text: 'Exposing',
      exposureTime: 5,
    });
    expect(expose('reading').text).toBe('Reading');
    expect(expose('reading').exposureTime).toBeUndefined();
    expect(expose('idle').text).toBe('Ready');
  });

  it('knows if it does not have power', () => {
    const off = keyword([false]);
    const statuses = [status(-10, 20, NOW - MAX_STATUS_AGE)];
    expect(get({ statuses }, { 'jaeger.fvc_power_camera': off }).text).toBe(
      'Power off'
    );
    expect(get({ statuses }, { 'jaeger.fvc_power_nuc': off }).text).toBe(
      'NUC off'
    );
  });

  it('checks the computer', () => {
    const check = (nodes: Keyword[], power?: boolean) =>
      get(
        { nodes },
        power === undefined ? {} : { 'jaeger.fvc_power_nuc': keyword([power]) }
      ).computer.text;
    expect(check([])).toBe('Unknown');
    expect(check([], false)).toBe('Off');
    expect(check([node(true, true)])).toBe('Connected');
    expect(check([node(true, true, 0)])).toBe('Unknown');
    expect(check([node(true, false)])).toBe('Docker not responding');
    expect(check([node(false, false)])).toBe('Not responding');
    expect(check([node(false, false)], false)).toBe('Off');
  });
});
