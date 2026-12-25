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
  type Alerts,
  getClearRuleCommand,
  getDownInstrumentCommand,
  getEnableCommand,
  getInstrumentNames,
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

describe('updateAlerts', () => {
  const values = ['a.b', 'Warn', 'at 1 UT', 'enabled', 'noack', -1];

  it('keeps the active alerts', () => {
    let alerts: Alerts = updateAlerts({}, active('a.b', 'c.d'));
    expect(alerts['a.b'].severity).toBe('?');
    alerts = updateAlerts(alerts, alert(values, 5));
    alerts = updateAlerts(alerts, active('a.b'));
    expect(Object.keys(alerts)).toEqual(['a.b']);
    expect(alerts['a.b']).toMatchObject({
      severity: 'warn',
      isEnabled: true,
      isAcknowledged: false,
      acknowledger: '-1',
      timestamp: 5,
    });
    // The time does not change if nothing else does.
    expect(updateAlerts(alerts, alert(values, 9))).toBe(alerts);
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
    let alerts = updateAlerts({}, alert(triggered('06:20:01'), 5));
    expect(alerts['a.b']).toMatchObject({ value: '1', timestamp: time });
    alerts = updateAlerts(alerts, alert(triggered('06:20:03'), 9));
    expect(alerts['a.b'].timestamp).toBe(time + 2000);

    const copy = { ...alert(values, 5), isCopy: true };
    expect(updateAlerts({}, copy)['a.b'].timestamp).toBe(0);
  });

  it('removes the alerts that are over', () => {
    const alerts = updateAlerts({}, alert(values));
    const over = ['a.b', 'ok', 'x', 'enabled', 'noack', -1];
    expect(updateAlerts(alerts, alert(over))).toEqual({});
  });

  it('ignores incomplete values and empty lists', () => {
    expect(updateAlerts({}, alert(values.slice(0, 5)))).toEqual({});
    expect(updateAlerts({}, active())).toEqual({});
    expect(updateAlerts({}, active(null))).toEqual({});
    expect(updateAlerts({}, active('None'))).toEqual({});
  });

  it('sorts by severity, time, and name', () => {
    let alerts = updateAlerts({}, active('z.z', 'b.b', 'a.a', 'c.c'));
    const rest = ['x', 'enabled', 'noack', -1];
    alerts = updateAlerts(alerts, alert(['b.b', 'critical', ...rest], 3));
    alerts = updateAlerts(alerts, alert(['c.c', 'critical', ...rest], 2));
    alerts = updateAlerts(alerts, alert(['a.a', 'info', ...rest], 1));
    expect(sortAlerts(alerts).map((a) => a.alertId)).toEqual([
      'c.c',
      'b.b',
      'a.a',
      'z.z',
    ]);
  });
});

describe('commands', () => {
  const base = updateAlerts(
    {},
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
