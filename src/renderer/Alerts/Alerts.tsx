/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Alerts.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack } from '@mui/material';
import { RefreshCw } from 'lucide-react';
import {
  BosonHeader,
  CommandIconButton,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { useServerChanges } from 'renderer/hooks';
import ActiveAlerts from './ActiveAlerts';
import DisabledRules from './DisabledRules';
import { STATUS_COMMAND } from './model';

export default function Alerts() {
  const server = useServerChanges();

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Alerts</WindowTitle>
        <CommandIconButton
          Icon={RefreshCw}
          label='Update the alerts'
          runningLabel='Updating the alerts'
          command={STATUS_COMMAND}
        />
      </BosonHeader>
      {/* The alerts of other server are not valid. */}
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack key={server} spacing={1.5}>
          <ActiveAlerts />
          <DisabledRules />
        </Stack>
      </WindowContent>
    </Box>
  );
}
