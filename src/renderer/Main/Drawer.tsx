/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-25
 *  @Filename: Drawer.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, List } from '@mui/material';
import {
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Settings,
} from 'lucide-react';
import React from 'react';
import { openWindow } from 'renderer/api';
import { DrawerListItem, PersistentDrawer } from 'renderer/Components';

export default function Drawer() {
  const [open, setOpen] = React.useState(false);

  return (
    <PersistentDrawer open={open}>
      <List disablePadding sx={{ overflowY: 'auto', overflowX: 'hidden' }}>
        <DrawerListItem
          name='log'
          Icon={ScrollText}
          text='New log window'
          onClick={openWindow}
          open={open}
        />
      </List>
      <Box data-tauri-drag-region sx={{ flexGrow: 1 }} />
      <List disablePadding>
        <DrawerListItem
          name='preferences'
          Icon={Settings}
          text='Preferences'
          onClick={openWindow}
          open={open}
        />
        <DrawerListItem
          name='drawer'
          Icon={open ? PanelLeftClose : PanelLeftOpen}
          text={open ? 'Collapse' : 'Expand'}
          onClick={() => setOpen(!open)}
          open={open}
        />
      </List>
    </PersistentDrawer>
  );
}
