/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: Columns.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';

/** The width of the window with which each column is as wide as with the minimum one. */
const TWO_COLUMNS_WIDTH = 780;

interface ColumnsProps {
  /** At the left or, if there is only one column, at the top. */
  first: React.ReactNode;
  second: React.ReactNode;
  /**
   * Whether the last panel of the first column is as tall as that of the second one, if
   * this is taller. Not if there is too much difference.
   */
  alignLast?: boolean;
}

/**
 * Two groups of two panels, next to each other if the window is wide enough. Those at the
 * top have the same height.
 */
export default function Columns(props: ColumnsProps) {
  const { first, second, alignLast = false } = props;
  return (
    <Box
      // Only with CSS, so that the forms keep what the user has written.
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: 1.5,
        [`@media (min-width: ${TWO_COLUMNS_WIDTH}px)`]: {
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gridTemplateRows: 'auto auto',
          gridAutoFlow: 'column',
          // The last one can be closed, and then it must not have empty space.
          [alignLast ? '& > :nth-of-type(4)' : '& > :nth-of-type(even)']: {
            alignSelf: 'start',
          },
        },
      }}
    >
      {first}
      {second}
    </Box>
  );
}
