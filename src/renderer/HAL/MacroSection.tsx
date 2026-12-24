/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: MacroSection.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { alpha, Box, Paper, Stack, Typography } from '@mui/material';
import { useStore } from 'renderer/hooks';

interface MacroSectionProps {
  title: string;
  /** The background if the user wants colours. */
  color: 'error' | 'info' | 'warning' | 'success';
  /** The controls cannot be used while the auto-pilot is running. */
  locked: boolean;
  actions?: React.ReactNode;
  /** Actions that can be used even if the section is locked. */
  unlockedActions?: React.ReactNode;
  children?: React.ReactNode;
}

export default function MacroSection(props: MacroSectionProps) {
  const { title, color, locked, actions, unlockedActions, children } = props;
  const [useColours] = useStore<boolean>('hal.useColours');
  const dimmed = { opacity: locked ? 0.5 : 1 };

  return (
    <Paper
      component='section'
      aria-label={title}
      variant='outlined'
      sx={{
        flexShrink: 0,
        px: 2,
        py: 1.5,
        bgcolor: useColours
          ? (theme) => alpha(theme.palette[color].main, 0.1)
          : 'background.paper',
      }}
    >
      <Stack spacing={1.25}>
        <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant='h6' sx={{ flexGrow: 1, ...dimmed }}>
            {title}
          </Typography>
          {unlockedActions}
          <Box inert={locked} sx={{ display: 'flex', gap: 1, ...dimmed }}>
            {actions}
          </Box>
        </Stack>
        <Box inert={locked} sx={dimmed}>
          {children}
        </Box>
      </Stack>
    </Paper>
  );
}
