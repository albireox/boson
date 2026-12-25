/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: StopExposures.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button } from '@mui/material';
import { OctagonX } from 'lucide-react';
import { useCommand } from 'renderer/hooks';

/** Stops all the exposures, also those of the auto-pilot. */
export default function StopExposures() {
  const { state, onClick } = useCommand({
    command: 'hal abort-exposures',
    requireConfirmation: true,
  });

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
