/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: WindowContent.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, type SxProps, type Theme } from '@mui/material';
import React from 'react';
import { setContentHeight } from 'renderer/api';

interface WindowContentProps {
  children?: React.ReactNode;
  sx?: SxProps<Theme>;
}

/**
 * The part of a window that scrolls, when its contents have a height of their own. The
 * window cannot be taller than needed to show all of them, to avoid an empty space.
 */
export default function WindowContent({ children, sx }: WindowContentProps) {
  const outer = React.useRef<HTMLDivElement>(null);
  const inner = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const container = outer.current;
    const content = inner.current;
    if (!container || !content) return undefined;

    let last = 0;
    const observer = new ResizeObserver(() => {
      // The rest of the window, such as the header, has a fixed height.
      const rest = window.innerHeight - container.clientHeight;
      const height = Math.ceil(rest + content.getBoundingClientRect().height);
      if (height === last) return;
      last = height;
      setContentHeight(height).catch(console.error);
    });
    observer.observe(container);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <Box ref={outer} sx={{ flexGrow: 1, minHeight: 0, overflow: 'auto' }}>
      {/* The margins of the children must count for the height. */}
      <Box ref={inner} sx={[{ display: 'flow-root' }, ...[sx ?? []].flat()]}>
        {children}
      </Box>
    </Box>
  );
}
