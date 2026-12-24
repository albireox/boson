/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: model.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getString, getStrings } from 'renderer/keywords';

/** Most severe first. */
export const SEVERITIES = [
  'critical',
  'serious',
  'warn',
  'apogeediskwarn',
  'info',
  'ok',
];

export interface Alert {
  alertId: string;
  /** `?` if only its name is known. */
  severity: string;
  value: string;
  isEnabled: boolean;
  isAcknowledged: boolean;
  acknowledger: string | null;
  /** UNIX time, in milliseconds, of the last change. Zero if not known. */
  timestamp: number;
}

export type Alerts = Readonly<Record<string, Alert>>;

/** A disabled alert, or an instrument that is down. */
export type Rule =
  | { kind: 'instrument'; id: string; instrument: string }
  | {
      kind: 'rule';
      id: string;
      alertId: string;
      severity: string;
      issuer: string;
    };

export interface AlertCommand {
  command: string;
  label: string;
}

/** The values that are not empty. */
function getNames(keyword: Keyword | undefined) {
  return getStrings(keyword)
    .map((value) => value.trim())
    .filter((value) => value !== '' && value !== 'None');
}

function createUnknownAlert(alertId: string): Alert {
  return {
    alertId,
    severity: '?',
    value: '?',
    isEnabled: true,
    isAcknowledged: false,
    acknowledger: null,
    timestamp: 0,
  };
}

function parseAlert(keyword: Keyword): Alert | null {
  // alert=alertID, severity, value, enabled|disabled, ack|noack, acknowledger
  const [alertId, severity, value, enabled, ack] = [0, 1, 2, 3, 4].map((ii) =>
    getString(keyword, ii)
  );
  if (keyword.values.length < 6 || !alertId || !severity) return null;

  return {
    alertId,
    severity: severity.toLowerCase(),
    value: value ?? '?',
    isEnabled: enabled?.toLowerCase() === 'enabled',
    isAcknowledged: ack?.toLowerCase() === 'ack',
    acknowledger: getString(keyword, 5) ?? null,
    timestamp: keyword.date,
  };
}

function isSame(a: Alert, b: Alert) {
  return (
    a.severity === b.severity &&
    a.value === b.value &&
    a.isEnabled === b.isEnabled &&
    a.isAcknowledged === b.isAcknowledged &&
    a.acknowledger === b.acknowledger
  );
}

/** Updates the alerts with a value of `alerts.activeAlerts` or `alerts.alert`. */
export function updateAlerts(alerts: Alerts, keyword: Keyword): Alerts {
  if (keyword.name === 'alerts.activeAlerts') {
    return Object.fromEntries(
      getNames(keyword).map((id) => [id, alerts[id] ?? createUnknownAlert(id)])
    );
  }

  const alert = parseAlert(keyword);
  if (!alert) return alerts;

  const previous = alerts[alert.alertId];
  if (previous && isSame(previous, alert)) return alerts;

  const next = { ...alerts, [alert.alertId]: alert };
  // The alert is over.
  if (alert.severity === 'ok') delete next[alert.alertId];
  return next;
}

/** By severity, then oldest first. */
export function sortAlerts(alerts: Alerts) {
  const order = (alert: Alert) => {
    const index = SEVERITIES.indexOf(alert.severity);
    return index < 0 ? SEVERITIES.length : index;
  };
  return Object.values(alerts).sort(
    (a, b) =>
      order(a) - order(b) ||
      a.timestamp - b.timestamp ||
      a.alertId.localeCompare(b.alertId)
  );
}

export function getAckCommand(alert: Alert): AlertCommand {
  const [verb, label] = alert.isAcknowledged
    ? ['UnAcknowledge', 'Unacknowledge']
    : ['Acknowledge', 'Acknowledge'];
  return {
    command: `alerts ${verb} id=${alert.alertId} severity=${alert.severity}`,
    label: `${label} ${alert.alertId}`,
  };
}

export function getEnableCommand(
  alert: Alert
): AlertCommand & { needsConfirm: boolean } {
  const verb = alert.isEnabled ? 'Disable' : 'Enable';
  return {
    command: `alerts ${verb} id=${alert.alertId} severity=${alert.severity}`,
    label: `${verb} ${alert.alertId}`,
    needsConfirm: alert.isEnabled,
  };
}

/**
 * The instruments that are down and then the disabled alerts. Each rule is sent as
 * `"(actor.keyword, severity, who)"`.
 */
export function parseRules(
  disabledRules: Keyword | undefined,
  downInstruments: Keyword | undefined
): Rule[] {
  const instruments: Rule[] = getNames(downInstruments)
    .sort((a, b) => a.localeCompare(b))
    .map((instrument) => ({
      kind: 'instrument',
      id: `instrument ${instrument}`,
      instrument,
    }));

  // Also works if the parts of a rule are different values.
  const text = getStrings(disabledRules).join(', ');
  const rules = new Map<string, Rule & { kind: 'rule' }>();
  for (const match of text.matchAll(/\(([^(),]+),([^(),]+),([^()]*)\)/g)) {
    const [alertId, severity, issuer] = match.slice(1).map((v) => v.trim());
    if (!alertId || !severity) continue;
    const id = `(${alertId},${severity.toLowerCase()})`;
    rules.set(id, {
      kind: 'rule',
      id,
      alertId,
      severity: severity.toLowerCase(),
      issuer,
    });
  }

  return [
    ...instruments,
    ...[...rules.values()].sort(
      (a, b) =>
        b.severity.localeCompare(a.severity) ||
        a.alertId.localeCompare(b.alertId)
    ),
  ];
}

export function getClearRuleCommand(rule: Rule): AlertCommand {
  if (rule.kind === 'instrument') {
    return {
      command: `alerts instrumentState instrument=${rule.instrument} up`,
      label: `Enable ${rule.instrument}`,
    };
  }
  return {
    command: `alerts enable id=${rule.alertId} severity=${rule.severity}`,
    label: `Enable ${rule.alertId} ${rule.severity}`,
  };
}

export function getAddRuleCommand(
  actor: string,
  keyword: string,
  severity: string
) {
  return `alerts disable id=${actor.trim()}.${keyword.trim()} severity=${severity}`;
}

export function getDownInstrumentCommand(instrument: string) {
  return `alerts instrumentState instrument=${instrument} down`;
}

export function getInstrumentNames(keyword: Keyword | undefined) {
  return getNames(keyword).sort((a, b) => a.localeCompare(b));
}
