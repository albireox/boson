/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: useDelayed.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';

/** Whether a value has been true for some time, in milliseconds. */
export default function useDelayed(value: boolean, delay: number) {
  const [isDelayed, setIsDelayed] = React.useState(false);
  React.useEffect(() => {
    if (!value) return undefined;
    const timer = window.setTimeout(() => setIsDelayed(true), delay);
    return () => {
      window.clearTimeout(timer);
      setIsDelayed(false);
    };
  }, [value, delay]);
  return value && isDelayed;
}
