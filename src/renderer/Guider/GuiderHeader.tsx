/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: GuiderHeader.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography } from '@mui/material';
import {
  BosonHeader,
  GfaExposureProgress,
  WindowTitle,
} from 'renderer/components';
import { ImageToolbar, type ImageToolbarProps } from 'renderer/FitsFrame';
import { useKeyword } from 'renderer/hooks';
import { getExposureNumber } from './logic';

function ExposureNumber() {
  const number = getExposureNumber(useKeyword('fliswarm.filename_bundle'));
  return (
    <Typography variant='caption' color='textSecondary' noWrap>
      Exposure #{number ?? '?'}
    </Typography>
  );
}

export default function GuiderHeader(props: ImageToolbarProps) {
  return (
    <BosonHeader>
      <WindowTitle>Guider</WindowTitle>
      <Box sx={{ width: 8 }} />
      <ExposureNumber />
      <Box sx={{ flexGrow: 1, px: 3 }}>
        <GfaExposureProgress />
      </Box>
      <ImageToolbar {...props} />
    </BosonHeader>
  );
}
