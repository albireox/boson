/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: severity.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export function getSeverityColor(severity: string) {
  if (severity === 'warn') return 'warning.main';
  if (severity === 'serious' || severity === 'critical') return 'error.main';
  return 'text.primary';
}
