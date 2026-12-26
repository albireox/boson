/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FpiShutter.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Button } from '@mui/material';
import { getValueColor } from 'renderer/components';
import { useIsCurrent, useKeyword } from 'renderer/hooks';
import { getFpiShutterCommand } from '../commands';
import { isFpiShutterOpen } from '../status';
import useDeviceCommand, { getVerbMessages } from '../useDeviceCommand';
import Row from './Row';

export default function FpiShutter(props: {
  onMessage: (message: string) => void;
}) {
  const position = useKeyword('apogeefpi.shutter_position');
  const current = useIsCurrent()(position);
  const { isRunning, run } = useDeviceCommand(props.onMessage);

  // A position that is not current is not used to decide what to do.
  const isOpen = current ? isFpiShutterOpen(position?.values) : null;

  return (
    <Box sx={{ borderTop: 1, borderColor: 'divider', px: 2, py: 0.5 }}>
      <Row label='FPI shutter'>
        <Button
          size='small'
          disabled={isRunning}
          onClick={() =>
            void run(
              getFpiShutterCommand(isOpen),
              getVerbMessages(isOpen !== true ? 'open' : 'close')
            )
          }
          sx={{ minWidth: 76, color: getValueColor(isOpen !== null) }}
        >
          {isOpen === null ? 'Unknown' : isOpen ? 'Open' : 'Closed'}
        </Button>
      </Row>
    </Box>
  );
}
