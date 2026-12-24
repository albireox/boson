/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: useConnectionStatus.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { type ConnectionStatus, watchConnectionStatus } from 'renderer/api';

/** The status of the connection, or `null` if it is not known yet. */
export default function useConnectionStatus() {
  const [status, setStatus] = React.useState<ConnectionStatus | null>(null);

  React.useEffect(() => watchConnectionStatus(setStatus), []);

  return status;
}
