/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useObservatory.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import useConnectionStatus from './useConnectionStatus';
import useStore from './useStore';

/**
 * The observatory to which boson is connected, `APO` or `LCO`. If it is not connected,
 * the one in the configuration.
 */
export default function useObservatory() {
  const status = useConnectionStatus();
  const [configured] = useStore<string>('connection.observatory');
  // The configuration may have changed since boson connected.
  return (status?.observatory || configured).toUpperCase();
}
