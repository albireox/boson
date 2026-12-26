/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useNow.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';

/** The current time, updated every `interval` milliseconds unless it is `null`. */
export default function useNow(interval: number | null) {
  const [now, setNow] = React.useState(Date.now);

  React.useEffect(() => {
    if (interval === null) return;
    const update = () => setNow(Date.now());
    const first = window.setTimeout(update);
    const timer = window.setInterval(update, interval);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [interval]);

  return now;
}
