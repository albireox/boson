/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: items.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

/** Something in the diagram that has details, which are shown when it is hovered. */
export type Item =
  | { kind: 'positioner'; id: number }
  | { kind: 'gfa'; id: number }
  | { kind: 'fvc'; id: 'fvc' }
  | { kind: 'sextant'; id: number }
  | { kind: 'fiducial'; id: string };

/** The value of the `data-item` attribute of the elements of the diagram. */
export function toItemKey(item: Item) {
  return `${item.kind}:${item.id}`;
}

export function parseItemKey(key: string | undefined): Item | null {
  const [kind, id] = key?.split(':') ?? [];
  switch (kind) {
    case 'positioner':
    case 'gfa':
    case 'sextant':
      return { kind, id: Number(id) };
    case 'fvc':
      return { kind, id: 'fvc' };
    case 'fiducial':
      return { kind, id };
    default:
      return null;
  }
}

/** The name of a positioner, as in the snapshots. */
export function getPositionerName(id: number) {
  return `P${id.toString().padStart(4, '0')}`;
}

/** The positioner in the search box: `P0012`, `12`, etc. */
export function parsePositionerName(text: string) {
  const match = /^p?0*(\d+)$/i.exec(text.trim());
  return match ? Number(match[1]) : undefined;
}
