/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: StopButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, Tooltip } from '@mui/material';
import { Square } from 'lucide-react';
import { useFeedback } from 'renderer/hooks';
import { STOP_COMMAND } from './robots';

/**
 * Stops the robots, no matter who moved them. It does not ask, and is always available,
 * also while the command is running, since the status can be late or not known. Without a
 * movement the command does nothing. It only has the icon until the robots move, but it
 * always does the same.
 */
export default function StopButton({ isMoving }: { isMoving: boolean }) {
  const { send } = useFeedback();

  return (
    <Tooltip title='Stop the robots now, without asking'>
      <Button
        color='error'
        variant={isMoving ? 'contained' : 'text'}
        aria-label='Stop the robots'
        onClick={() => void send(STOP_COMMAND, { showFailure: true })}
        // As tall as the other buttons. It grows to the left, so it is still under the
        // pointer if the robots start to move just before a click.
        sx={{
          flexShrink: 0,
          gap: 1,
          height: 34,
          ...(!isMoving && { px: 0, width: 34 }),
        }}
      >
        <Square size={14} />
        {isMoving && 'Stop'}
      </Button>
    </Tooltip>
  );
}
