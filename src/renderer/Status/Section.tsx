/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Section.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography } from '@mui/material';

interface SectionProps {
  title: string;
  /** Columns of fields, in wide windows. */
  columns?: number;
  children: React.ReactNode;
}

export function Section({ title, columns = 1, children }: SectionProps) {
  return (
    <Box sx={{ px: 2, py: 1, minWidth: 0 }}>
      <Typography variant='overline' component='h2' color='text.secondary'>
        {title}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          columnGap: 3,
          gridTemplateColumns: {
            xs: '1fr',
            sm: `repeat(${columns}, minmax(0, 1fr))`,
          },
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

interface FieldProps {
  label: string;
  value: React.ReactNode;
  unit?: string;
}

export function Field({ label, value, unit }: FieldProps) {
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'baseline' }}>
      <Typography
        variant='body2'
        color='text.secondary'
        sx={{ width: 100, flexShrink: 0 }}
      >
        {label}
      </Typography>
      <Typography variant='caption' sx={{ overflowWrap: 'anywhere' }}>
        {value}
      </Typography>
      <Typography variant='caption' color='text.secondary'>
        {unit}
      </Typography>
    </Box>
  );
}
