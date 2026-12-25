/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: CommandLines.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import React from 'react';

interface CommandLinesProps {
  text: string;
  /** The line that is running, from zero. */
  current: number | null;
}

/** The commands while they are running, when they cannot be edited. */
export default function CommandLines({ text, current }: CommandLinesProps) {
  const currentRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  return (
    <Box
      sx={(theme) => ({
        height: '100%',
        overflow: 'auto',
        py: 1,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        fontFamily: theme.typography.fontFamilyMono,
        fontSize: 12.5,
        lineHeight: '20px',
      })}
    >
      {text.split('\n').map((line, index) => (
        <Box
          // The lines do not change while this is shown.
          key={index}
          ref={index === current ? currentRef : undefined}
          aria-current={index === current ? 'step' : undefined}
          sx={{
            px: 1.5,
            minHeight: 20,
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            color: index === current ? 'text.primary' : 'text.secondary',
            bgcolor: index === current ? 'action.selected' : undefined,
          }}
        >
          {line}
        </Box>
      ))}
    </Box>
  );
}
