/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Header.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, LinearProgress, Typography } from '@mui/material';
import React from 'react';
import type { Keyword } from 'renderer/api';
import { BosonHeader, WindowTitle } from 'renderer/components';
import { ImageToolbar, type ImageToolbarProps } from 'renderer/FitsFrame';
import { useKeywordListener } from 'renderer/hooks';
import { getExposureNumber, NO_EXPOSURE, updateExposure } from './values';

function Progress() {
  const [exposure, setExposure] = React.useState(NO_EXPOSURE);
  const [now, setNow] = React.useState(() => Date.now());

  useKeywordListener(['fliswarm.exposure_state'], (keyword) =>
    setExposure((previous) => updateExposure(previous, keyword))
  );

  const integrating = exposure.phase === 'integrating';
  React.useEffect(() => {
    if (!integrating) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [integrating]);

  const elapsed = Math.max(0, now - exposure.start) / 1000;

  return (
    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
      {exposure.phase !== 'idle' && (
        <LinearProgress
          aria-label='Exposure progress'
          variant={
            integrating && exposure.seenIdle && exposure.duration > 0
              ? 'determinate'
              : 'indeterminate'
          }
          value={Math.min(100, (elapsed / exposure.duration) * 100) || 0}
        />
      )}
    </Box>
  );
}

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
      <Box sx={{ flexGrow: 1, minWidth: 0, px: 3 }}>
        <Progress />
      </Box>
      <ImageToolbar {...toolbar} />
    </BosonHeader>
  );
}
