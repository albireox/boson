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
  /** Over an image or a drawing, which must not be visible through it. */
  isFloating?: boolean;
}

export default function StatusBadge(props: StatusBadgeProps) {
  const { text, color, isFloating = false } = props;
  return (
    <Box
      component='span'
      sx={(theme) => {
        const main = color
          ? theme.palette[color].main
          : theme.palette.text.secondary;
        const tint = alpha(main, 0.12);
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
          bgcolor: tint,
          ...(isFloating && {
            px: 1.25,
            py: 0.5,
            border: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            backgroundImage: `linear-gradient(${tint}, ${tint})`,
          }),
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
