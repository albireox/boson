/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: model.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { describe, expect, it } from 'vite-plus/test';
import type { Keyword } from 'renderer/api';
import {
  getAckCommand,
  getAddRuleCommand,
  getClearRuleCommand,
  getDownInstrumentCommand,
  getEnableCommand,
  getInstrumentNames,
  NO_ALERTS,
  parseRules,
  parseValue,
  sortAlerts,
  updateAlerts,
} from './model';

function keyword(name: string, values: unknown[], date = 1): Keyword {
  return { id: date, date, name, values, commander: null, code: 'i' };
}

const active = (...ids: unknown[]) => keyword('alerts.activeAlerts', ids);
const alert = (values: unknown[], date = 1) =>
  keyword('alerts.alert', values, date);

/** The alerts after receiving some keywords. */
const getAlerts = (...keywords: Keyword[]) =>
  keywords.reduce(updateAlerts, NO_ALERTS).alerts;

describe('updateAlerts', () => {
  const values = ['a.b', 'Warn', 'at 1 UT', 'enabled', 'noack', -1];

  it('keeps the active alerts', () => {
    expect(getAlerts(active('a.b', 'c.d'))['a.b'].severity).toBe('?');
    const state = [
      active('a.b', 'c.d'),
      alert(values, 5),
      active('a.b'),
    ].reduce(updateAlerts, NO_ALERTS);
    expect(Object.keys(state.alerts)).toEqual(['a.b']);
    expect(state.alerts['a.b']).toMatchObject({
      severity: 'warn',
      isEnabled: true,
      isAcknowledged: false,
      acknowledger: '-1',
      timestamp: 5,
    });
    // The time does not change if nothing else does.
    expect(updateAlerts(state, alert(values, 9))).toBe(state);
  });

  it('adds new alerts before they are in the list', () => {
    const alerts = getAlerts(
      keyword('alerts.activeAlerts', [], 5),
      alert(values, 6)
    );
    expect(Object.keys(alerts)).toEqual(['a.b']);
  });

  it('does not add again an alert that is over', () => {
    // The last values, when a window opens. The list is always the first one.
    const list = keyword('alerts.activeAlerts', [], 9);
    expect(getAlerts(list, alert(values, 5))).toEqual({});

    // The copies sent by the hub when boson connects.
    const copy = { ...alert(values, 9), isCopy: true };
    expect(getAlerts({ ...list, isCopy: true }, copy)).toEqual({});
    expect(getAlerts(copy)).toEqual({});

    // They still have the details of an alert that is in the list.
    const listed = keyword('alerts.activeAlerts', ['a.b'], 9);
    expect(getAlerts(listed, copy)['a.b'].severity).toBe('warn');
    expect(getAlerts(listed, alert(values, 5))['a.b'].severity).toBe('warn');
  });

  it('gets when it was triggered', () => {
    const time = Date.UTC(2026, 11, 24, 6, 20, 1);
    expect(parseValue('at 2026-12-24 06:20:01 UT found T-Bar')).toEqual({
      value: 'T-Bar',
      time,
    });
    expect(parseValue('at 2026-12-24 06:20:01; last seen 543 sec ago')).toEqual(
      { value: 'last seen 543 sec ago', time }
    );
    expect(parseValue('at None UT found 1')).toEqual({
      value: 'at None UT found 1',
    });

    const triggered = (text: string) => [
      'a.b',
      'warn',
      `at 2026-12-24 ${text} UT found 1`,
      'enabled',
      'noack',
      -1,
    ];
    const first = alert(triggered('06:20:01'), 5);
    expect(getAlerts(first)['a.b']).toMatchObject({
      value: '1',
      timestamp: time,
    });
    const second = alert(triggered('06:20:03'), 9);
    expect(getAlerts(first, second)['a.b'].timestamp).toBe(time + 2000);

    const copy = { ...alert(values, 5), isCopy: true };
    expect(getAlerts(active('a.b'), copy)['a.b'].timestamp).toBe(0);
  });

  it('removes the alerts that are over', () => {
    const over = ['a.b', 'ok', 'x', 'enabled', 'noack', -1];
    expect(getAlerts(alert(values), alert(over))).toEqual({});
  });

  it('ignores incomplete values and empty lists', () => {
    expect(getAlerts(alert(values.slice(0, 5)))).toEqual({});
    expect(getAlerts(active())).toEqual({});
    expect(getAlerts(active(null))).toEqual({});
    expect(getAlerts(active('None'))).toEqual({});
  });

  it('sorts by severity, time, and name', () => {
    const rest = ['x', 'enabled', 'noack', -1];
    const alerts = getAlerts(
      active('z.z', 'b.b', 'a.a', 'c.c'),
      alert(['b.b', 'critical', ...rest], 3),
      alert(['c.c', 'critical', ...rest], 2),
      alert(['a.a', 'info', ...rest], 1)
    );
    expect(sortAlerts(alerts).map((a) => a.alertId)).toEqual([
      'c.c',
      'b.b',
      'a.a',
      'z.z',
    ]);
  });
});

describe('commands', () => {
  const base = getAlerts(
    alert(['a.b', 'serious', 'x', 'enabled', 'noack', -1])
  )['a.b'];

  it('acknowledges and disables alerts', () => {
    expect(getAckCommand(base).command).toBe(
      'alerts Acknowledge id=a.b severity=serious'
    );
    expect(getAckCommand({ ...base, isAcknowledged: true }).command).toBe(
      'alerts UnAcknowledge id=a.b severity=serious'
    );
    expect(getEnableCommand(base)).toEqual({
      command: 'alerts Disable id=a.b severity=serious',
      label: 'Disable a.b',
      needsConfirm: true,
    });
    expect(getEnableCommand({ ...base, isEnabled: false })).toEqual({
      command: 'alerts Enable id=a.b severity=serious',
      label: 'Enable a.b',
      needsConfirm: false,
    });
  });

  it('parses and clears the rules', () => {
    const rules = parseRules(
      keyword('alerts.disabledAlertRules', [
        '(a.b, warn, APO.Jose)',
        '(c.d, critical, -1)',
      ]),
      keyword('alerts.downInstruments', ['boss', '', null])
    );
    expect(rules.map((r) => getClearRuleCommand(r).command)).toEqual([
      'alerts instrumentState instrument=boss up',
      'alerts enable id=c.d severity=critical',
      'alerts enable id=a.b severity=warn',
    ]);
    expect(rules[2]).toMatchObject({ issuer: 'APO.Jose' });
  });

  it('parses rules split in several values', () => {
    const rules = parseRules(
      keyword('alerts.disabledAlertRules', ['(a.b', 'warn', 'APO.Jose)']),
      undefined
    );
    expect(rules).toMatchObject([{ alertId: 'a.b', severity: 'warn' }]);
    expect(parseRules(undefined, undefined)).toEqual([]);
  });

  it('adds rules and marks instruments down', () => {
    expect(getAddRuleCommand(' boss ', ' temp ', 'warn')).toBe(
      'alerts disable id=boss.temp severity=warn'
    );
    expect(getDownInstrumentCommand('apogee')).toBe(
      'alerts instrumentState instrument=apogee down'
    );
    expect(
      getInstrumentNames(keyword('alerts.instrumentNames', ['b', '', 'a']))
    ).toEqual(['a', 'b']);
  });
});
