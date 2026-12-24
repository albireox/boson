/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useWindowSize.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';

function subscribe(listener: () => void) {
  window.addEventListener('resize', listener);
  return () => window.removeEventListener('resize', listener);
}

/** The size of the window, in pixels. */
export default function useWindowSize() {
  const width = React.useSyncExternalStore(subscribe, () => window.innerWidth);
  const height = React.useSyncExternalStore(
    subscribe,
    () => window.innerHeight
  );
  return { width, height };
}
