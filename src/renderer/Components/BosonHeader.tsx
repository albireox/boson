/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-26
 *  @Filename: BosonHeader.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Paper, Stack } from '@mui/material';
import { isMac } from 'renderer/platform';

interface BosonHeaderHeaderProps {
  fixed?: boolean;
  color?: string;
  children?: React.ReactNode;
  pl?: number;
  pr?: number;
  spacing?: number;
  visible?: boolean;
}

export default function BosonHeader(props: BosonHeaderHeaderProps) {
  const {
    fixed = false,
    color,
    children,
    // Leave space for the window buttons.
    pl = isMac ? 10 : 2,
    pr = 2,
    spacing = 2,
    visible = true,
  } = props;
  return (
    <Paper
      data-tauri-drag-region='deep'
      sx={(theme) => ({
        height: '50px',
        minHeight: '50px',
        position: fixed ? 'fixed' : 'relative',
        top: 0,
        width: '100%',
        bgcolor: 'background.default',
        borderRadius: 0,
        zIndex: 10,
        backgroundColor: color ?? theme.palette.background.paper,
        visibility: visible ? 'inherit' : 'hidden',
      })}
      elevation={1}
    >
      <Stack
        direction='row'
        spacing={spacing}
        sx={{
          alignItems: 'center',
          height: '100%',
          width: '100%',
          pl: pl,
          pr: pr,
        }}
      >
        {children}
      </Stack>
    </Paper>
  );
}
