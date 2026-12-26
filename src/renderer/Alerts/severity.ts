/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: severity.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { StatusColor } from 'renderer/components';

const SEVERITY_LABELS: Record<string, string> = {
  critical: 'Critical',
  serious: 'Serious',
  warn: 'Warn',
  apogeediskwarn: 'APOGEE disk warn',
  info: 'Info',
  '?': 'Unknown',
};

export function getSeverityLabel(severity: string) {
  return SEVERITY_LABELS[severity] ?? severity;
}

/** Missing if it does not need attention. */
export function getSeverityColor(severity: string): StatusColor | undefined {
  if (severity === 'warn' || severity === 'apogeediskwarn') return 'warning';
  if (severity === 'serious' || severity === 'critical') return 'error';
  return undefined;
}
