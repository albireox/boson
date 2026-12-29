/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Header.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography } from '@mui/material';
import type { Keyword } from 'renderer/api';
import {
  BosonHeader,
  GfaExposureProgress,
  WindowTitle,
} from 'renderer/components';
import { ImageToolbar, type ImageToolbarProps } from 'renderer/FitsFrame';
import { getExposureNumber } from './values';

interface HeaderProps extends ImageToolbarProps {
  bundle: Keyword | undefined;
}

export default function Header({ bundle, ...toolbar }: HeaderProps) {
  const number = getExposureNumber(bundle);

  return (
    <BosonHeader>
      <WindowTitle>Collimate</WindowTitle>
      <Box sx={{ width: 8 }} />
      {number !== 0 && (
        <Typography
          variant='caption'
          color='textSecondary'
          noWrap
          sx={{ flexShrink: 0 }}
        >
          Exposure #{number ?? '?'}
        </Typography>
      )}
      <Box sx={{ flex: '1 1 0', minWidth: 0, px: 2 }}>
        <GfaExposureProgress />
      </Box>
      <ImageToolbar {...toolbar} />
    </BosonHeader>
  );
}
