/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: WindowContent.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, type SxProps, type Theme } from '@mui/material';
import { useContentHeight } from 'renderer/hooks';

interface WindowContentProps {
  children?: React.ReactNode;
  sx?: SxProps<Theme>;
}

/**
 * The part of a window that scrolls, when its contents have a height of their own. The
 * window cannot be taller than needed to show all of them, to avoid an empty space.
 */
export default function WindowContent({ children, sx }: WindowContentProps) {
  const { outer, inner } = useContentHeight();

  return (
    <Box ref={outer} sx={{ flexGrow: 1, minHeight: 0, overflow: 'auto' }}>
      {/* The margins of the children must count for the height. */}
      <Box ref={inner} sx={[{ display: 'flow-root' }, ...[sx ?? []].flat()]}>
        {children}
      </Box>
    </Box>
  );
}
