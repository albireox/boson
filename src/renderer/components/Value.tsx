/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Value.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { type SxProps, type Theme, Typography } from '@mui/material';

export type Severity = 'normal' | 'warning' | 'error';

const COLORS = {
  normal: 'text.primary',
  warning: 'warning.main',
  error: 'error.main',
} as const;

/** The colour of a value, for `sx`. Grey if it is not reliable. */
export function getValueColor(current: boolean, severity: Severity = 'normal') {
  return current ? COLORS[severity] : 'text.disabled';
}

interface ValueProps {
  children: React.ReactNode;
  severity?: Severity;
  /** Whether the value is reliable. */
  current?: boolean;
  sx?: SxProps<Theme>;
}

/** The value of something sent by an actor. */
export default function Value(props: ValueProps) {
  const { children, severity, current = true, sx } = props;
  return (
    <Typography
      variant='value'
      sx={[
        { minWidth: 0, color: getValueColor(current, severity) },
        ...[sx ?? []].flat(),
      ]}
    >
      {children}
    </Typography>
  );
}
