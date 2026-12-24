/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Hal.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import React from 'react';
import { sendCommand } from 'renderer/api';
import { BosonHeader, WindowContent } from 'renderer/components';
import { useIsMacroRunning, useKeyword } from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import ApogeeDomeFlat from './ApogeeDomeFlat';
import AutoPilot from './AutoPilot';
import { getAutoPilotMacroName } from './commands';
import DesignPanel from './DesignPanel';
import Expose from './Expose';
import GotoField from './GotoField';
import PreloadedBanner from './PreloadedBanner';
import Scripts from './Scripts';

export default function Hal() {
  const macro = getAutoPilotMacroName(getString(useKeyword('hal.version')));
  const locked = useIsMacroRunning(macro);

  React.useEffect(() => {
    sendCommand('hal status --full', { internal: true }).catch(console.error);
  }, []);

  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <BosonHeader>
        <Typography variant='h5' component='h1'>
          HAL
        </Typography>
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack spacing={1.5}>
          <PreloadedBanner />
          <DesignPanel />
          <AutoPilot macro={macro} />
          <GotoField locked={locked} />
          <Expose locked={locked} />
          <ApogeeDomeFlat locked={locked} />
          <Scripts locked={locked} />
        </Stack>
      </WindowContent>
    </Box>
  );
}
