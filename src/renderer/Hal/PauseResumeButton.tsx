/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: PauseResumeButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button } from '@mui/material';
import { Pause, Play } from 'lucide-react';
import { useFeedback, useKeyword } from 'renderer/hooks';
import { getPauseCommand } from './commands';

export default function PauseResumeButton({
  macro,
}: {
  macro: 'auto' | 'expose';
}) {
  const { send } = useFeedback();
  const paused = Boolean(useKeyword('hal.expose_is_paused')?.values[0]);
  const Icon = paused ? Play : Pause;

  return (
    <Button
      startIcon={<Icon size={14} />}
      onClick={() =>
        void send(getPauseCommand(macro, paused), { showFailure: true })
      }
    >
      {paused ? 'Resume' : 'Pause'}
    </Button>
  );
}
