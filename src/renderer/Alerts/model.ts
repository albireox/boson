/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: model.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';
import { getString, getStrings } from 'renderer/keywords';

/** Makes the actor send all the alerts. Tron does not remember their details. */
export const STATUS_COMMAND = 'alerts status';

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
  /** UNIX time, in milliseconds, when it was triggered. Zero if not known. */
  timestamp: number;
  /** Whether the time is the one in the alert. */
  hasTime: boolean;
}

export type Alerts = Readonly<Record<string, Alert>>;

export interface AlertsState {
  alerts: Alerts;
  /** When the actor sent the last list of active alerts, or `null` if it is not known. */
  listedAt: number | null;
}

export const NO_ALERTS: AlertsState = { alerts: {}, listedAt: null };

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
    hasTime: false,
  };
}

/**
 * The time and the value are in the same text (see `keywordFmt` in `alerts_main.py` of
 * twistedAlertsActor), such as `at 2026-12-24 10:00:00 UT found 1`.
 */
export function parseValue(text: string) {
  const match = /^at (\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)(?: UT found|;)\s*/.exec(
    text
  );
  if (!match) return { value: text };
  return {
    value: text.slice(match[0].length),
    time: Date.parse(`${match[1]}T${match[2]}Z`),
  };
}

function parseAlert(keyword: Keyword): Alert | null {
  // alert=alertID, severity, value, enabled|disabled, ack|noack, acknowledger
  const [alertId, severity, value, enabled, ack] = [0, 1, 2, 3, 4].map((ii) =>
    getString(keyword, ii)
  );
  if (keyword.values.length < 6 || !alertId || !severity) return null;

  const parsed = parseValue(value ?? '?');
  return {
    alertId,
    severity: severity.toLowerCase(),
    value: parsed.value,
    isEnabled: enabled?.toLowerCase() === 'enabled',
    isAcknowledged: ack?.toLowerCase() === 'ack',
    acknowledger: getString(keyword, 5) ?? null,
    // It is not known when a copy was sent.
    timestamp: parsed.time ?? (keyword.isCopy ? 0 : keyword.date),
    hasTime: parsed.time !== undefined,
  };
}

function isSame(a: Alert, b: Alert) {
  return (
    a.severity === b.severity &&
    a.value === b.value &&
    // Only if the alert says it, since otherwise it is when it was received.
    (a.timestamp === b.timestamp || !b.hasTime) &&
    a.isEnabled === b.isEnabled &&
    a.isAcknowledged === b.isAcknowledged &&
    a.acknowledger === b.acknowledger
  );
}

/**
 * Updates the alerts with a value of `alerts.activeAlerts` or `alerts.alert`.
 *
 * When an alert is over the actor only sends the list without it (see `clear` in
 * `alerts_main.py`), so the last value of `alerts.alert` can be of one that is over. It is
 * received again when connecting or opening a window, and cannot add an alert to the list.
 */
export function updateAlerts(
  state: AlertsState,
  keyword: Keyword
): AlertsState {
  const { alerts, listedAt } = state;
  if (keyword.name === 'alerts.activeAlerts') {
    return {
      alerts: Object.fromEntries(
        getNames(keyword).map((id) => [
          id,
          alerts[id] ?? createUnknownAlert(id),
        ])
      ),
      listedAt: keyword.date,
    };
  }

  const alert = parseAlert(keyword);
  if (!alert) return state;

  const previous = alerts[alert.alertId];
  // A new alert is sent before the list that includes it. It is not known when a copy was.
  const isNew =
    !keyword.isCopy && (listedAt === null || keyword.date >= listedAt);
  if (!previous && !isNew) return state;
  if (previous && isSame(previous, alert)) return state;

  const next = { ...alerts, [alert.alertId]: alert };
  // The alert is over.
  if (alert.severity === 'ok') delete next[alert.alertId];
  return { alerts: next, listedAt };
}

function getSeverityOrder(severity: string) {
  const index = SEVERITIES.indexOf(severity);
  return index < 0 ? SEVERITIES.length : index;
}

/** By severity, then oldest first. */
export function sortAlerts(alerts: Alerts) {
  const order = (alert: Alert) => getSeverityOrder(alert.severity);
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
        getSeverityOrder(a.severity) - getSeverityOrder(b.severity) ||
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
