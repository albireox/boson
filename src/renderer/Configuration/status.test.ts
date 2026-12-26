/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: status.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import { formatFailure, getStatus, type StatusOptions } from './status';

const CONNECTED_AT = 10;

function keyword(values: unknown[], options: Partial<Keyword> = {}): Keyword {
  return {
    id: 1,
    date: 20,
    name: 'x.y',
    values,
    commander: null,
    code: ':',
    ...options,
  };
}

function get(options: Partial<StatusOptions>) {
  const { isActive, notice } = getStatus({
    id: 12,
    loaded: keyword([12]),
    file: undefined,
    isConnected: true,
    isCurrent: (value) => (value?.date ?? 0) >= CONNECTED_AT,
    failure: null,
    ...options,
  });
  return { isActive, severity: notice?.severity, text: notice?.text };
}

const FILE = '/data/logs/jaeger/configurations/60429/configuration-12.json';

describe('status of the configuration', () => {
  it('is active if jaeger has sent it', () => {
    const active = { isActive: true, severity: undefined, text: undefined };
    expect(get({})).toEqual(active);
    // The file confirms a value that is a copy, or old.
    const file = keyword([FILE]);
    expect(get({ loaded: keyword([12], { isCopy: true }), file })).toEqual(
      active
    );
    expect(get({ loaded: keyword([12], { date: 5 }), file })).toEqual(active);
    expect(get({ loaded: undefined, file })).toEqual(active);
  });

  it('says if it is not confirmed', () => {
    const copy = keyword([12], { isCopy: true });
    expect(get({ loaded: copy })).toMatchObject({
      isActive: true,
      severity: 'info',
    });
    // The file is of other configuration.
    const file = keyword([FILE.replace('12', '11')]);
    expect(get({ loaded: copy, file }).severity).toBe('info');
  });

  it('says if it is old', () => {
    expect(get({ loaded: keyword([12], { date: 5 }) })).toMatchObject({
      isActive: false,
      severity: 'warning',
    });
    expect(get({ isConnected: false })).toMatchObject({
      isActive: false,
      severity: 'warning',
    });
  });

  it('says why jaeger failed', () => {
    const failure = 'A configuration must first be loaded.';
    expect(get({ failure })).toEqual({
      isActive: false,
      severity: 'error',
      text: `${failure} Configuration 12 may not be loaded any more.`,
    });
    for (const id of [null, undefined]) {
      expect(get({ id, failure }).text).toBe(failure);
      expect(get({ id }).severity).toBeUndefined();
    }
  });

  it('formats the errors', () => {
    expect(formatFailure('Failed')).toBe('Failed.');
    expect(formatFailure('Failed. ')).toBe('Failed.');
    expect(formatFailure(null)).toBe('The command failed.');
  });
});
