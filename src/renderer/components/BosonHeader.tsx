/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-26
 *  @Filename: BosonHeader.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Stack } from '@mui/material';
import { isMac } from 'renderer/platform';

interface BosonHeaderProps {
  children?: React.ReactNode;
}

/** The top of a window. The window can be moved by dragging it. */
export default function BosonHeader({ children }: BosonHeaderProps) {
  return (
    <Stack
      direction='row'
      spacing={0.5}
      data-tauri-drag-region='deep'
      sx={{
        position: 'relative',
        zIndex: 10,
        alignItems: 'center',
        flexShrink: 0,
        height: 50,
        width: '100%',
        // Leave space for the window buttons.
        pl: isMac ? 11 : 2,
        pr: 1.5,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      {children}
    </Stack>
  );
}
