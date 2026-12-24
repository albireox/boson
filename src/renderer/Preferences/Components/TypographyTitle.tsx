/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-12-09
 *  @Filename: TypographyTitle.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Typography } from '@mui/material';
import React from 'react';

type PreferencesTypographyType = {
  children?: React.ReactNode;
};

export function TypographyTitle(props: PreferencesTypographyType) {
  const { children } = props;

  return (
    <Typography
      variant='body2'
      gutterBottom
      sx={[
        {
          fontSize: 14,
        },
        (theme) => ({
          minWidth: '150px',
          color: theme.palette.text.primary,
          userSelect: 'none',
          alignSelf: 'center',
        }),
      ]}
    >
      {children}
    </Typography>
  );
}

export function TypographyDescription(props: PreferencesTypographyType) {
  const { children } = props;

  return (
    <Typography
      variant='body2'
      sx={{
        color: 'text.secondary',
      }}
    >
      {children}
    </Typography>
  );
}
