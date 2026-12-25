/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-25
 *  @Filename: Drawer.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Divider, List } from '@mui/material';
import {
  AudioWaveform,
  Crosshair,
  Hexagon,
  Gauge,
  Images,
  Lightbulb,
  Lock,
  type LucideIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Rainbow,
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

interface WindowItem {
  name: string;
  text: string;
  Icon: LucideIcon;
  /** If it is only useful in one of them. */
  observatory?: string;
}

/** Those in each group are sorted by importance. */
const GROUPS: { name: string; windows: WindowItem[] }[] = [
  {
    name: 'Tools',
    windows: [
      { name: 'log', text: 'New log window', Icon: ScrollText },
      { name: 'HAL', text: 'HAL', Icon: Workflow },
      { name: 'guider', text: 'Guider', Icon: Crosshair },
    ],
  },
  {
    name: 'Instruments',
    windows: [
      { name: 'FPS', text: 'FPS', Icon: Hexagon },
      { name: 'boss', text: 'BOSS', Icon: Rainbow },
      { name: 'apogee', text: 'APOGEE', Icon: AudioWaveform },
      { name: 'snapshots', text: 'Snapshots', Icon: Images },
    ],
  },
  {
    name: 'TCC',
    windows: [
      { name: 'status', text: 'Status', Icon: Gauge },
      { name: 'slew', text: 'Slews and offsets', Icon: Telescope },
      { name: 'mcp', text: 'MCP', Icon: Lightbulb, observatory: 'APO' },
      { name: 'lamps', text: 'Lamps', Icon: Lightbulb, observatory: 'LCO' },
      {
        name: 'interlocks',
        text: 'Interlocks',
        Icon: Lock,
        observatory: 'APO',
      },
      {
        name: 'mirrorstatus',
        text: 'Mirror status',
        Icon: Rows3,
        observatory: 'APO',
      },
    ],
  },
];

export default function Drawer() {
  const [open, setOpen] = React.useState(false);
  const current = useObservatory();
  const isAvailable = ({ observatory }: WindowItem) =>
    !observatory || observatory === current;

  return (
    <PersistentDrawer open={open}>
      <List disablePadding sx={{ overflowY: 'auto', overflowX: 'hidden' }}>
        {GROUPS.map((group, index) => (
          <React.Fragment key={group.name}>
            {index > 0 && <Divider component='li' sx={{ mx: 2, my: 0.5 }} />}
            {group.windows.filter(isAvailable).map(({ name, text, Icon }) => (
              <DrawerListItem
                key={name}
                name={name}
                Icon={Icon}
                text={text}
                onClick={openWindow}
                open={open}
              />
            ))}
          </React.Fragment>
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
