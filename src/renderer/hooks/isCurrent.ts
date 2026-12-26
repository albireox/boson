/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: isCurrent.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { Keyword } from 'renderer/api';

/**
 * Whether a value was received, or confirmed by the server, since boson connected.
 * `connectedAt` is `null` if it is not connected.
 */
export default function isCurrent(
  keyword: Keyword | undefined,
  connectedAt: number | null
) {
  return (
    keyword !== undefined &&
    connectedAt !== null &&
    (keyword.confirmedAt ?? keyword.date) >= connectedAt
  );
}
