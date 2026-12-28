/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-27
 *  @Filename: useClock.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { getClockOffset } from 'renderer/api';
import getClock from './getClock';
import useNow from './useNow';
import useObservatory from './useObservatory';

/** The back-end only measures the offset again after one hour, or if it failed. */
const CHECK_INTERVAL = 10 * 60_000;

/**
 * The UTC time, updated every second. Use it instead of the time of the computer when the
 * time is shown or matters, since the clock may be in TAI.
 */
export default function useClock() {
  const observatory = useObservatory();
  const [offset, setOffset] = React.useState<number | null>();
  const computerTime = useNow(1000);

  React.useEffect(() => {
    const update = () => {
      getClockOffset()
        .then(setOffset)
        .catch((error: unknown) => {
          console.error(error);
          setOffset((last) => last ?? null);
        });
    };
    update();
    const timer = window.setInterval(update, CHECK_INTERVAL);
    return () => window.clearInterval(timer);
  }, []);

  return getClock(computerTime, offset, observatory);
}
