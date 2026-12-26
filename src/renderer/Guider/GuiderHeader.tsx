/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: GuiderHeader.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, LinearProgress, Typography } from '@mui/material';
import React from 'react';
import { BosonHeader, WindowTitle } from 'renderer/components';
import { ImageToolbar, type ImageToolbarProps } from 'renderer/FitsFrame';
import { useKeyword, useKeywordListener } from 'renderer/hooks';
import { type Exposure, getExposureNumber, updateExposure } from './logic';

function ExposureNumber() {
  const number = getExposureNumber(useKeyword('fliswarm.filename_bundle'));
  return (
    <Typography variant='caption' color='textSecondary' noWrap>
      Exposure #{number ?? '?'}
    </Typography>
  );
}

function ExposureProgress() {
  const [exposure, setExposure] = React.useState<Exposure>({ phase: 'idle' });
  const [now, setNow] = React.useState(0);
  const isIntegrating = exposure.phase === 'integrating';

  useKeywordListener(['fliswarm.exposure_state'], (keyword) => {
    setNow(Date.now());
    setExposure((current) => updateExposure(current, keyword));
  });

  React.useEffect(() => {
    if (!isIntegrating) return undefined;
    const interval = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(interval);
  }, [isIntegrating]);

  if (exposure.phase !== 'integrating') {
    return exposure.phase === 'reading' ? (
      <LinearProgress aria-label='Reading' />
    ) : null;
  }

  const elapsed = (now - exposure.start) / 1000;
  return (
    <LinearProgress
      aria-label='Exposing'
      variant='determinate'
      value={Math.max(0, Math.min(100, (elapsed / exposure.duration) * 100))}
    />
  );
}

export default function GuiderHeader(props: ImageToolbarProps) {
  return (
    <BosonHeader>
      <WindowTitle>Guider</WindowTitle>
      <Box sx={{ width: 8 }} />
      <ExposureNumber />
      <Box sx={{ flexGrow: 1, px: 3 }}>
        <ExposureProgress />
      </Box>
      <ImageToolbar {...props} />
    </BosonHeader>
  );
}
