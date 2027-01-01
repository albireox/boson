/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: gfas.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { MAX_STATUS_AGE } from './cameras';
import { getGfa, type GfaKeywords, updateOffDates } from './gfas';

const NOW = 10_000_000;

function keyword(values: unknown[], date = NOW): Keyword {
  return { id: 1, date, name: 'x.y', values, commander: null, code: 'i' };
}

/** A real one, except the temperature of the base. */
function status(base: number, date = NOW) {
  return keyword(
    [
      'gfa3',
      'gfa3n',
      'MicroLine ML4240',
      'ML0132718',
      292,
      256,
      1,
      1,
      50,
      2,
      2098,
      2050,
      0,
      0,
      2048,
      2048,
      -5.8125,
      base,
      0,
      38,
    ],
    date
  );
}

function get(keywords: Partial<GfaKeywords>) {
  const all = { statuses: [], exposures: [], nodes: [], ...keywords };
  const { tone, text } = getGfa(3, all, NOW);
  return [tone, text];
}

const off = keyword([true, true, false, true, true, true]);

describe('guide cameras', () => {
  it('reads the status', () => {
    const keywords = { statuses: [status(4)], exposures: [], nodes: [] };
    expect(getGfa(3, keywords, NOW)).toEqual({
      id: 3,
      tone: 'success',
      text: 'Ready',
      summary: '-5.8°C',
      ccdTemperature: -5.8125,
      baseTemperature: 4,
      baseTone: 'success',
      coolerPower: 38,
      date: NOW,
    });
    expect(getGfa(1, keywords, NOW).tone).toBe('unknown');
  });

  it('checks the temperature', () => {
    expect(get({ statuses: [status(29)] })).toEqual(['success', 'Ready']);
    expect(get({ statuses: [status(30)] })).toEqual(['warning', 'Too hot']);
    expect(get({ statuses: [status(35)] })).toEqual(['error', 'Too hot']);
    const hot = { statuses: [status(35)], exposures: [], nodes: [] };
    expect(getGfa(3, hot, NOW).summary).toBe('35.0°C');

    // It is also known if there is other problem.
    const old = {
      ...hot,
      statuses: [status(31, NOW - MAX_STATUS_AGE)],
      power: off,
    };
    expect(getGfa(3, old, NOW)).toMatchObject({
      tone: 'off',
      baseTone: 'warning',
    });
  });

  it('shows the exposures', () => {
    const expose = (state: string, date = NOW) =>
      get({
        statuses: [status(4)],
        exposures: [keyword(['gfa3', 'gfa3n', state, 'object'], date)],
      });
    expect(expose('integrating')).toEqual(['info', 'Exposing']);
    expect(expose('reading')).toEqual(['reading', 'Reading']);
    expect(expose('done')).toEqual(['success', 'Ready']);
    expect(expose('failed')).toEqual(['error', 'Failed']);
    expect(expose('integrating', NOW - MAX_STATUS_AGE)[0]).toBe('success');
  });

  it('finds those that do not respond', () => {
    const statuses = [status(4, NOW - MAX_STATUS_AGE)];
    expect(get({ statuses })).toEqual(['warning', 'Not responding']);
    const old = { statuses, exposures: [], nodes: [] };
    expect(getGfa(3, old, NOW).summary).toBe('No data');
    expect(get({ statuses, power: off })).toEqual(['off', 'Power off']);
    expect(get({ computerPower: off })).toEqual(['off', 'NUC off']);
    const node = keyword(['gfa3', 'sdss-gfa3', 'tcp://a', false, false]);
    expect(get({ nodes: [node] })[0]).toBe('error');
    // The power is only known when someone asks for it.
    expect(get({ statuses: [status(4)], power: off })[0]).toBe('success');
  });

  it('ignores the status from before the power was off', () => {
    const offDates = updateOffDates({}, off);
    expect(offDates).toEqual({ 3: NOW });
    const statuses = [status(4, NOW - 1000)];
    expect(get({ statuses, power: off, offDates })).toEqual([
      'off',
      'Power off',
    ]);
    expect(get({ statuses, computerPower: off, offDates })).toEqual([
      'off',
      'NUC off',
    ]);

    // With power again, but it has not sent anything since then.
    const on = keyword([true, true, true, true, true, true], NOW + 1000);
    const dates = updateOffDates(offDates, on);
    expect(dates).toBe(offDates);
    expect(get({ statuses, power: on, offDates: dates })).toEqual([
      'warning',
      'Not responding',
    ]);
    const replied = [status(4, NOW + 2000)];
    expect(get({ statuses: replied, power: on, offDates: dates })).toEqual([
      'success',
      'Ready',
    ]);
  });

  it('does not use the date of a copy of the power', () => {
    expect(updateOffDates({}, { ...off, isCopy: true })).toEqual({});
  });
});
