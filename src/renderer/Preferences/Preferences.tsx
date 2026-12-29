/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-14
 *  @Filename: Preferences.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListSubheader,
  Typography,
} from '@mui/material';
import * as React from 'react';
import { isMac } from 'renderer/platform';
import {
  AdvancedPane,
  AppearancePane,
  ConnectionPane,
  InterfacePane,
  NotificationsPane,
} from './panes';
import GuiderPane from './panes/windows/GuiderPane';
import HalPane from './panes/windows/HalPane';
import InstrumentsPane from './panes/windows/InstrumentsPane';
import LogPane from './panes/windows/LogPane';
import ScriptsPane from './panes/windows/ScriptsPane';
import TelescopePane from './panes/windows/TelescopePane';

const PANES = {
  General: {
    Connection: ConnectionPane,
    Appearance: AppearancePane,
    Interface: InterfacePane,
    Notifications: NotificationsPane,
    Advanced: AdvancedPane,
  },
  Windows: {
    Guider: GuiderPane,
    HAL: HalPane,
    Instruments: InstrumentsPane,
    Log: LogPane,
    Scripts: ScriptsPane,
    Telescope: TelescopePane,
  },
};

export default function Preferences() {
  const [selected, setSelected] = React.useState('Connection');

  const Pane = Object.values(PANES)
    .flatMap((panes) => Object.entries(panes))
    .find(([title]) => title === selected)?.[1];

  return (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        display: 'grid',
        gridTemplateColumns: '200px 1fr',
      }}
    >
      <Box
        component='nav'
        data-tauri-drag-region='deep'
        sx={{
          pt: isMac ? 5 : 1,
          px: 1,
          borderRight: 1,
          borderColor: 'divider',
        }}
      >
        {Object.entries(PANES).map(([section, panes]) => (
          <List
            key={section}
            disablePadding
            sx={{ mb: 2 }}
            subheader={
              <ListSubheader
                disableSticky
                sx={(theme) => ({
                  ...theme.typography.overline,
                  px: 1.25,
                  py: 1,
                  color: 'text.secondary',
                  bgcolor: 'transparent',
                })}
              >
                {section}
              </ListSubheader>
            }
          >
            {Object.keys(panes).map((title) => (
              <ListItem key={title} disablePadding sx={{ py: 0.25 }}>
                <ListItemButton
                  selected={title === selected}
                  onClick={() => setSelected(title)}
                  sx={{ px: 1.25, py: 0.75 }}
                >
                  <Typography variant='body1'>{title}</Typography>
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        ))}
      </Box>
      <Box
        component='main'
        sx={{
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          minHeight: 0,
        }}
      >
        {/* Out of the part that scrolls, to always have where to move the window. */}
        <Box data-tauri-drag-region sx={{ flexShrink: 0, height: 40 }} />
        <Box
          sx={{
            flexGrow: 1,
            minHeight: 0,
            px: 4,
            pb: 5,
            overflowX: 'hidden',
            overflowY: 'auto',
          }}
        >
          {Pane && <Pane />}
        </Box>
      </Box>
    </Box>
  );
}
