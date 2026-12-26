/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useIsCurrent.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import type { Keyword } from 'renderer/api';
import isCurrent from './isCurrent';
import useConnectionStatus from './useConnectionStatus';

/**
 * Returns a function that tells if the value of a keyword is reliable: boson is connected
 * and has received it, or the server has confirmed it, since then.
 */
export default function useIsCurrent() {
  const status = useConnectionStatus();
  const connectedAt = status?.state === 'connected' ? status.connectedAt : null;

  return React.useCallback(
    (keyword: Keyword | undefined) => isCurrent(keyword, connectedAt),
    [connectedAt]
  );
}
