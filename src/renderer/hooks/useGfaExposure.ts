/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: useGfaExposure.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { keywords } from 'renderer/api';
import { NO_EXPOSURE, updateExposure } from 'renderer/gfaExposure';
import isCurrent from './isCurrent';
import useConnectionStatus from './useConnectionStatus';

/** The exposure of the guide cameras, only with what was received since boson connected. */
export default function useGfaExposure() {
  const [exposure, setExposure] = React.useState(NO_EXPOSURE);
  const status = useConnectionStatus();
  const connectedAt = status?.state === 'connected' ? status.connectedAt : null;

  React.useEffect(() => {
    if (connectedAt === null) return undefined;
    const stop = keywords.listen(['fliswarm.exposure_state'], (keyword) => {
      if (!isCurrent(keyword, connectedAt)) return;
      setExposure((current) => updateExposure(current, keyword));
    });
    return () => {
      stop();
      // It is not known what happens with the exposure while boson is not connected.
      setExposure(NO_EXPOSURE);
    };
  }, [connectedAt]);

  return exposure;
}
