/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-04
 *  @Filename: PersistentDrawer.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Drawer } from '@mui/material';
import { isMac } from 'renderer/platform';

const OPEN_WIDTH = 200;
// The width of the window buttons in macOS.
const CLOSED_WIDTH = 76;

export interface PersistentDrawerProps {
  open?: boolean;
  children?: React.ReactNode;
}

/** A side bar that is always visible, but only shows the icons when closed. */
export default function PersistentDrawer(props: PersistentDrawerProps) {
  const { open = false, children } = props;

  const width = open ? OPEN_WIDTH : CLOSED_WIDTH;

  return (
    <Drawer
      variant='permanent'
      sx={{ width, flexShrink: 0 }}
      slotProps={{
        paper: {
          sx: (theme) => ({
            width,
            pb: 1,
            overflowX: 'hidden',
            whiteSpace: 'nowrap',
            bgcolor: 'background.default',
            transition: theme.transitions.create('width'),
          }),
        },
      }}
    >
      {/* The space for the window buttons. */}
      <Box
        data-tauri-drag-region
        sx={{ flexShrink: 0, height: isMac ? 40 : 8 }}
      />
      {children}
    </Drawer>
  );
}
