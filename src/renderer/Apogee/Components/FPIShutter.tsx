/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FPIShutter.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Button } from '@mui/material';
import { useIsCurrent, useKeyword } from 'renderer/hooks';
import { fpiShutter } from '../commands';
import { fpiShutterOpen } from '../status';
import useDeviceCommand, { verbMessages } from '../useDeviceCommand';
import Row from './Row';
import { valueColor } from './Value';

export default function FPIShutter(props: {
  onMessage: (message: string) => void;
}) {
  const position = useKeyword('apogeefpi.shutter_position');
  const current = useIsCurrent()(position);
  const { isRunning, run } = useDeviceCommand(props.onMessage);

  // A position that is not current is not used to decide what to do.
  const isOpen = current ? fpiShutterOpen(position?.values) : null;

  return (
    <Box sx={{ borderTop: 1, borderColor: 'divider', py: 0.5 }}>
      <Row label='FPI shutter'>
        <Button
          size='small'
          disabled={isRunning}
          onClick={() =>
            void run(
              fpiShutter(isOpen),
              verbMessages(isOpen !== true ? 'open' : 'close')
            )
          }
          sx={{ minWidth: 72, color: valueColor(isOpen !== null) }}
        >
          {isOpen === null ? '?' : isOpen ? 'Open' : 'Closed'}
        </Button>
      </Row>
    </Box>
  );
}
