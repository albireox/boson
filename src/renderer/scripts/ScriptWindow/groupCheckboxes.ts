/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: groupCheckboxes.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

/**
 * The rows in which the parameters are shown, in the same order. Each one has its own,
 * except the checkboxes that are together, which share it.
 */
export default function groupCheckboxes<T extends { type?: string }>(
  parameters: [string, T][]
) {
  const rows: [string, T][][] = [];
  for (const entry of parameters) {
    const last = rows.at(-1);
    const isCheckbox = entry[1].type === 'boolean';
    if (last && isCheckbox && last[0][1].type === 'boolean') last.push(entry);
    else rows.push([entry]);
  }
  return rows;
}
