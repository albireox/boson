/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useActors.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { useKeywords } from './useKeywords';
import useObservatory from './useObservatory';
import useStore from './useStore';

/** The actors of the observatory, in alphabetical order. Includes the hub, if any. */
export default function useActors() {
  const observatory = useObservatory();
  const [actors] = useStore<string[] | undefined>(`actors.${observatory}`);
  // Only the hub sends these.
  const hub = useKeywords(['hub.version', 'hub.user']);
  const hasHub = Object.values(hub).some((keyword) => keyword !== undefined);

  return [...(actors ?? []), ...(hasHub ? ['hub'] : [])].toSorted();
}
