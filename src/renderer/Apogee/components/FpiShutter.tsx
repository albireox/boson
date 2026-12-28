/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FpiShutter.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Button, Stack, Tooltip } from '@mui/material';
import { Value } from 'renderer/components';
import { useIsCurrent, useKeyword } from 'renderer/hooks';
import { getFpiShutterCommand } from '../commands';
import { isFpiShutterOpen } from '../status';
import useDeviceCommand, { getVerbMessages } from '../useDeviceCommand';
import Row from './Row';

const ACTIONS = [
  { action: 'open', text: 'Open' },
  { action: 'close', text: 'Close' },
] as const;

/**
 * The state of the shutter, and a button for each command. Both are always available, since
 * the actor does not know the position after a restart.
 */
export default function FpiShutter(props: {
  onMessage: (message: string) => void;
}) {
  const position = useKeyword('apogeefpi.shutter_position');
  const isCurrent = useIsCurrent();
  const { isRunning, run } = useDeviceCommand(props.onMessage);
  const isOpen = isFpiShutterOpen(position?.values);

  return (
    <Box sx={{ borderTop: 1, borderColor: 'divider', px: 2, py: 0.5 }}>
      <Row label='FPI shutter' isTitle>
        <Value current={isCurrent(position) && isOpen !== null}>
          {isOpen === null ? 'Unknown' : isOpen ? 'Open' : 'Closed'}
        </Value>
        <Stack direction='row' spacing={0.75} sx={{ ml: 'auto' }}>
          {ACTIONS.map(({ action, text }) => (
            <Tooltip
              key={action}
              title={`${text} the FPI shutter and that of the cal box`}
            >
              <span>
                <Button
                  size='small'
                  aria-label={`${text} the FPI shutter`}
                  disabled={isRunning}
                  onClick={() =>
                    void run(
                      getFpiShutterCommand(action),
                      getVerbMessages(`FPI shutter ${action}`)
                    )
                  }
                  sx={{ minWidth: 60 }}
                >
                  {text}
                </Button>
              </span>
            </Tooltip>
          ))}
        </Stack>
      </Row>
    </Box>
  );
}
