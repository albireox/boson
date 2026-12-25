/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Hal.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack } from '@mui/material';
import React from 'react';
import { sendCommand } from 'renderer/api';
import { BosonHeader, WindowContent, WindowTitle } from 'renderer/components';
import {
  useConnectionStatus,
  useIsMacroRunning,
  useKeyword,
  useObservatory,
} from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import ApogeeDomeFlat from './ApogeeDomeFlat';
import AutoPilot from './AutoPilot';
import { getAutoPilotMacroName } from './commands';
import DesignPanel from './DesignPanel';
import Expose from './Expose';
import GotoField from './GotoField';
import Scripts from './Scripts';
import StopExposures from './StopExposures';

export default function Hal() {
  const macro = getAutoPilotMacroName(getString(useKeyword('hal.version')));
  const observatory = useObservatory();
  const locked = useIsMacroRunning(macro);

  // Also after connecting again, since what HAL is doing may have changed.
  const status = useConnectionStatus();
  const connectedAt = status?.state === 'connected' ? status.connectedAt : null;
  React.useEffect(() => {
    if (connectedAt === null) return;
    sendCommand('hal status --full', { internal: true }).catch(console.error);
  }, [connectedAt]);

  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <BosonHeader>
        <WindowTitle>HAL</WindowTitle>
        <Box sx={{ flexGrow: 1 }} />
        <StopExposures />
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack spacing={1.5}>
          <DesignPanel />
          <AutoPilot macro={macro} />
          <GotoField locked={locked} />
          <Expose locked={locked} />
          {/* The macro needs the gang connector and the flat field petals of APO. */}
          {observatory !== 'LCO' && <ApogeeDomeFlat locked={locked} />}
          <Scripts locked={locked} />
        </Stack>
      </WindowContent>
    </Box>
  );
}
