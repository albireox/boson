/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-12-09
 *  @Filename: useEventListener.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

import React from 'react';

// Adapted from https://usehooks.com/useEventListener/

export default function useEventListener(
  eventName: string,
  handler: (...args: any[]) => void,
  removeAllListeners = false
) {
  const savedHandler = React.useRef(handler);
  // Update ref.current value if handler changes.
  // This allows our effect below to always get latest handler ...
  // ... without us needing to pass it in effect deps array ...
  // ... and potentially cause effect to re-run every render.
  React.useEffect(() => {
    savedHandler.current = handler;
  }, [handler]);

  React.useEffect(() => {
    if (removeAllListeners)
      window.electron.ipcRenderer.removeAllListeners(eventName);

    return window.electron.ipcRenderer.on(eventName, (...args: any[]) => {
      savedHandler.current(...args);
    });
  }, [eventName, removeAllListeners]);
}
