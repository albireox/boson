/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-25
 *  @Filename: Drawer.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import KeyboardArrowLeftIcon from '@mui/icons-material/KeyboardArrowLeft';
import MenuIcon from '@mui/icons-material/Menu';
import NotesIcon from '@mui/icons-material/Notes';
import SettingsIcon from '@mui/icons-material/Settings';
import { Box, List, Stack } from '@mui/material';
import React from 'react';
import { openWindow } from 'renderer/api';
import { DrawerListItem, PersistentDrawer } from 'renderer/Components';

export default function Drawer() {
  const [open, setOpen] = React.useState(false);

  return (
    <PersistentDrawer open={open}>
      <Stack direction='column' sx={{ height: '100%' }}>
        <List sx={{ overflowY: 'auto', overflowX: 'hidden' }}>
          <DrawerListItem
            name='log'
            icon={<NotesIcon />}
            text='New log window'
            onClick={openWindow}
            open={open}
          />
        </List>
        <Box data-tauri-drag-region sx={{ flexGrow: 1 }} />
        <List>
          <DrawerListItem
            name='preferences'
            icon={<SettingsIcon />}
            text='Preferences'
            onClick={openWindow}
            open={open}
          />
          <DrawerListItem
            name='drawer'
            icon={open ? <KeyboardArrowLeftIcon /> : <MenuIcon />}
            text={open ? 'Collapse' : 'Expand'}
            onClick={() => setOpen(!open)}
            open={open}
          />
        </List>
      </Stack>
    </PersistentDrawer>
  );
}
