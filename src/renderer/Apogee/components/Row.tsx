/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Row.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography } from '@mui/material';

export const LABEL_WIDTH = 108;

/** A label with its value or controls. */
export default function Row(props: {
  label: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: `${LABEL_WIDTH}px minmax(0, 1fr)`,
        columnGap: 1,
        alignItems: 'center',
        minHeight: 30,
        py: 0.25,
      }}
    >
      <Typography variant='overline' color='text.secondary' noWrap>
        {props.label}
      </Typography>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 1,
          rowGap: 0.5,
        }}
      >
        {props.children}
      </Box>
    </Box>
  );
}
