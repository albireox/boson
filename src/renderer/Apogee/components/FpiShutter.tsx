/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FpiShutter.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import { useIsCurrent, useKeyword } from 'renderer/hooks';
import { getFpiShutterCommand } from '../commands';
import { isFpiShutterOpen } from '../status';
import ShutterRow from './ShutterRow';

export default function FpiShutter(props: {
  onMessage: (message: string) => void;
}) {
  const position = useKeyword('apogeefpi.shutter_position');
  const isCurrent = useIsCurrent();

  return (
    <Box sx={{ borderTop: 1, borderColor: 'divider', px: 2, py: 0.5 }}>
      <ShutterRow
        label='FPI shutter'
        isTitle
        name='FPI shutter'
        alsoMoves='that of the cal box'
        isOpen={isFpiShutterOpen(position?.values)}
        current={isCurrent(position)}
        getCommand={getFpiShutterCommand}
        onMessage={props.onMessage}
      />
    </Box>
  );
}
