/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: StopExposures.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button } from '@mui/material';
import { OctagonX } from 'lucide-react';
import {
  useCommand,
  useIsCurrent,
  useIsMacroRunning,
  useKeywords,
  useObservatory,
} from 'renderer/hooks';
import { mayBeExposing } from './exposure';

/**
 * Stops all the exposures, also those of the auto-pilot. It is hidden if it is known that
 * there are none.
 */
export default function StopExposures() {
  const { state, onClick } = useCommand({
    command: 'hal abort-exposures',
    requireConfirmation: true,
  });

  const observatory = useObservatory();
  const isCurrent = useIsCurrent();
  // The cameras are idle between the exposures of the macro.
  const isMacroRunning = useIsMacroRunning('expose');
  const {
    'boss.exposureState': boss,
    'yao.sp2_status_names': yao,
    'apogee.exposureState': apogee,
  } = useKeywords([
    'boss.exposureState',
    'yao.sp2_status_names',
    'apogee.exposureState',
  ]);

  const isVisible =
    state === 'running' ||
    isMacroRunning ||
    mayBeExposing({ boss, yao, apogee }, observatory, isCurrent);
  if (!isVisible) return null;

  return (
    <Button
      color='error'
      startIcon={<OctagonX size={15} />}
      aria-busy={state === 'running'}
      onClick={onClick}
    >
      Stop exposures
    </Button>
  );
}
