/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: useIterations.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { useKeywordHistory } from 'renderer/hooks';
import { getIterations } from './iterations';

/** All the iterations of the guider that the back-end keeps, oldest first. */
export default function useIterations() {
  const fits = useKeywordHistory('cherno.astrometry_fit');
  const guideRms = useKeywordHistory('cherno.guide_rms');
  const fitRms = useKeywordHistory('cherno.fit_rms_camera');
  const corrections = useKeywordHistory('cherno.correction_applied');
  const configurations = useKeywordHistory('jaeger.configuration_loaded');

  return React.useMemo(
    () =>
      getIterations({ fits, guideRms, fitRms, corrections, configurations }),
    [fits, guideRms, fitRms, corrections, configurations]
  );
}
