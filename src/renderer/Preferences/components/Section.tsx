/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Section.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Paper, Stack, Typography } from '@mui/material';

interface SectionProps {
  title: string;
  /** Shown to the right of the title. */
  action?: React.ReactNode;
  children: React.ReactNode;
}

/** A group of related settings in a pane. */
export function Section({ title, action, children }: SectionProps) {
  return (
    <Box component='section'>
      <Stack
        direction='row'
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: 28,
          mb: 1,
        }}
      >
        <Typography
          variant='overline'
          component='h2'
          sx={{ color: 'text.secondary' }}
        >
          {title}
        </Typography>
        {action}
      </Stack>
      {children}
    </Box>
  );
}

/** A box with a list of `SettingRow`. */
export function SettingList({ children }: React.PropsWithChildren) {
  return (
    <Paper
      variant='outlined'
      sx={{
        borderRadius: 1.5,
        '& > * + *': { borderTop: 1, borderColor: 'divider' },
      }}
    >
      {children}
    </Paper>
  );
}

interface SettingRowProps {
  title: string;
  description?: string;
  /** The control to change the setting. */
  children: React.ReactNode;
}

export function SettingRow({ title, description, children }: SettingRowProps) {
  return (
    <Stack
      direction='row'
      spacing={3}
      sx={{ alignItems: 'center', minHeight: 52, px: 2, py: 1.25 }}
    >
      <Box sx={{ flexGrow: 1 }}>
        <Typography variant='body1'>{title}</Typography>
        {description && (
          <Typography variant='body2' sx={{ color: 'text.secondary' }}>
            {description}
          </Typography>
        )}
      </Box>
      <Box sx={{ flexShrink: 0 }}>{children}</Box>
    </Stack>
  );
}
