/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useIsExposing.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import isExposing, { type IsExposingOptions } from './isExposing';
import { useKeywords } from './useKeywords';
import useObservatory from './useObservatory';

/** Whether any of the spectrographs, or a specific one, is exposing. */
export default function useIsExposing(options?: IsExposingOptions) {
  const observatory = useObservatory();
  const {
    'boss.exposureState': boss,
    'yao.sp2_status_names': yao,
    'apogee.exposureState': apogee,
  } = useKeywords([
    'boss.exposureState',
    'yao.sp2_status_names',
    'apogee.exposureState',
  ]);

  return isExposing({ boss, yao, apogee }, observatory, options);
}
