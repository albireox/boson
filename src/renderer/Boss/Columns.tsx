/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: Columns.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack } from '@mui/material';

/** The width of the window with which each column is as wide as with the minimum one. */
const TWO_COLUMNS_WIDTH = 780;

interface ColumnsProps {
  /** At the left or, if there is only one column, at the top. */
  first: React.ReactNode;
  second: React.ReactNode;
}

/** Two groups of panels, next to each other if the window is wide enough. */
export default function Columns({ first, second }: ColumnsProps) {
  return (
    <Box
      // Only with CSS, so that the forms keep what the user has written.
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: 1.5,
        alignItems: 'start',
        [`@media (min-width: ${TWO_COLUMNS_WIDTH}px)`]: {
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        },
      }}
    >
      <Stack spacing={1.5}>{first}</Stack>
      <Stack spacing={1.5}>{second}</Stack>
    </Box>
  );
}
