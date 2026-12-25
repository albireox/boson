/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useServerChanges.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import useConnectionStatus from './useConnectionStatus';

/** A number that changes when boson connects to a different server. */
export default function useServerChanges() {
  const status = useConnectionStatus();
  // The tunnels to both observatories can use the same port.
  const address = status?.host
    ? `${status.observatory}/${status.host}:${status.port}`
    : '';

  const [server, setServer] = React.useState({ address, changes: 0 });
  if (address && address !== server.address) {
    const changes = server.address ? server.changes + 1 : server.changes;
    setServer({ address, changes });
  }

  return server.changes;
}
