/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-25
 *  @Filename: Drawer.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, List } from '@mui/material';
import {
  Crosshair,
  Hexagon,
  Gauge,
  Images,
  Lightbulb,
  Lock,
  type LucideIcon,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Rows3,
  ScrollText,
  Settings,
  Telescope,
  Workflow,
} from 'lucide-react';
import React from 'react';
import { openWindow } from 'renderer/api';
import { DrawerListItem, PersistentDrawer } from 'renderer/components';
import { useObservatory } from 'renderer/hooks';

const WINDOWS: {
  name: string;
  text: string;
  Icon: LucideIcon;
  /** If it is only useful in one of them. */
  observatory?: string;
}[] = [
  { name: 'log', text: 'New log window', Icon: ScrollText },
  { name: 'snapshots', text: 'Snapshots', Icon: Images },
  { name: 'guider', text: 'Guider', Icon: Crosshair },
  { name: 'HAL', text: 'HAL', Icon: Workflow },
  { name: 'FPS', text: 'FPS', Icon: Hexagon },
  { name: 'status', text: 'Status', Icon: Gauge },
  { name: 'slew', text: 'Slews and offsets', Icon: Telescope },
  {
    name: 'mirrorstatus',
    text: 'Mirror status',
    Icon: Rows3,
    observatory: 'APO',
  },
  { name: 'mcp', text: 'MCP', Icon: Lightbulb, observatory: 'APO' },
  { name: 'lamps', text: 'Lamps', Icon: Lightbulb, observatory: 'LCO' },
  { name: 'interlocks', text: 'Interlocks', Icon: Lock, observatory: 'APO' },
  { name: 'chat', text: 'Chat', Icon: MessageSquare },
];

export default function Drawer() {
  const [open, setOpen] = React.useState(false);
  const current = useObservatory();
  const windows = WINDOWS.filter(
    ({ observatory }) => !observatory || observatory === current
  );

  return (
    <PersistentDrawer open={open}>
      <List disablePadding sx={{ overflowY: 'auto', overflowX: 'hidden' }}>
        {windows.map(({ name, text, Icon }) => (
          <DrawerListItem
            key={name}
            name={name}
            Icon={Icon}
            text={text}
            onClick={openWindow}
            open={open}
          />
        ))}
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
