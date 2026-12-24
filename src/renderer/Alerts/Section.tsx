/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Section.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Paper, Stack, Typography } from '@mui/material';
import React from 'react';

interface SectionProps {
  title: string;
  /** Shown next to the title. */
  actions: React.ReactNode;
  children: React.ReactNode;
}

export default function Section({ title, actions, children }: SectionProps) {
  return (
    <Box component='section'>
      <Stack
        direction='row'
        spacing={1}
        useFlexGap
        sx={{
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          mb: 1,
        }}
      >
        <Typography variant='h6'>{title}</Typography>
        {actions}
      </Stack>
      <Paper variant='outlined' sx={{ overflowX: 'auto' }}>
        {children}
      </Paper>
    </Box>
  );
}
