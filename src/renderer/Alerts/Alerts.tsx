/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Alerts.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack } from '@mui/material';
import { RefreshCw } from 'lucide-react';
import React from 'react';
import { showAllContents } from 'renderer/api';
import {
  BosonHeader,
  CommandIconButton,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { useServerChanges } from 'renderer/hooks';
import ActiveAlerts from './ActiveAlerts';
import DisabledRules, { type RuleDialog } from './DisabledRules';
import { STATUS_COMMAND } from './model';

/** Enough for the largest dialog, since the user cannot make the window taller. */
const DIALOG_HEIGHT = 350;

function Contents() {
  const [dialog, setDialog] = React.useState<RuleDialog | null>(null);

  const changeDialog = (newDialog: RuleDialog | null) => {
    setDialog(newDialog);
    if (newDialog) showAllContents().catch(console.error);
  };

  return (
    <WindowContent
      sx={{ px: 2, py: 1.5, minHeight: dialog ? DIALOG_HEIGHT : undefined }}
    >
      <Stack spacing={1.5}>
        <ActiveAlerts />
        <DisabledRules dialog={dialog} onDialogChange={changeDialog} />
      </Stack>
    </WindowContent>
  );
}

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
      <Contents key={server} />
    </Box>
  );
}
