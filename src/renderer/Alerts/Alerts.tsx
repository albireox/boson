/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Alerts.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import { BosonHeader, WindowContent } from 'renderer/components';
import ActiveAlerts from './ActiveAlerts';
import DisabledRules from './DisabledRules';
import { useServerChanges } from 'renderer/hooks';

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
        <Typography variant='h6' noWrap>
          Alerts
        </Typography>
      </BosonHeader>
      {/* The alerts of other server are not valid. */}
      <WindowContent sx={{ p: 2 }}>
        <Stack key={server} spacing={2.5}>
          <ActiveAlerts />
          <DisabledRules />
        </Stack>
      </WindowContent>
    </Box>
  );
}
