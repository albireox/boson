/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: StatusBadge.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { alpha, Box } from '@mui/material';

export type StatusColor = 'success' | 'warning' | 'error';

interface StatusBadgeProps {
  text: string;
  /** Grey if missing. */
  color?: StatusColor;
}

export default function StatusBadge({ text, color }: StatusBadgeProps) {
  return (
    <Box
      component='span'
      sx={(theme) => {
        const main = color
          ? theme.palette[color].main
          : theme.palette.text.secondary;
        return {
          ...theme.typography.overline,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.75,
          px: 1,
          py: 0.25,
          borderRadius: 0.5,
          color: main,
          whiteSpace: 'nowrap',
          overflowWrap: 'normal',
          bgcolor: alpha(main, 0.12),
          '&::before': {
            content: '""',
            width: 6,
            height: 6,
            borderRadius: '50%',
            bgcolor: 'currentColor',
          },
        };
      }}
    >
      {text}
    </Box>
  );
}
