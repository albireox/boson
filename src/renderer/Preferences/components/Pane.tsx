/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-14
 *  @Filename: Pane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';

export type PaneProps = {
  title: string;
  children: React.ReactNode;
};

/** All the settings of a category. */
export default function Pane({ title, children }: PaneProps) {
  return (
    <Box sx={{ maxWidth: 680, mx: 'auto' }}>
      <Typography
        data-tauri-drag-region
        variant='h2'
        component='h1'
        sx={{ pb: 3 }}
      >
        {title}
      </Typography>
      <Stack spacing={4}>{children}</Stack>
    </Box>
  );
}
