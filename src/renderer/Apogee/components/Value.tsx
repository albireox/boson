/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Value.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Typography } from '@mui/material';
import type { Severity } from '../values';

const COLORS = {
  normal: 'text.primary',
  warning: 'warning.main',
  error: 'error.main',
} as const;

export interface ValueProps {
  children: React.ReactNode;
  severity?: Severity;
  /** Grey if the value is not reliable. */
  current: boolean;
}

export function getValueColor(current: boolean, severity: Severity = 'normal') {
  return current ? COLORS[severity] : 'text.disabled';
}

export default function Value({ children, severity, current }: ValueProps) {
  return (
    <Typography
      variant='body2'
      component='span'
      sx={{
        fontFamily: 'fontFamilyMono',
        fontSize: 13,
        color: getValueColor(current, severity),
        minWidth: 0,
      }}
    >
      {children}
    </Typography>
  );
}
