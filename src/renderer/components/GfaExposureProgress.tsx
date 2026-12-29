/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: GfaExposureProgress.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { LinearProgress, Stack, Typography } from '@mui/material';
import { getGfaProgress } from 'renderer/gfaExposure';
import { useGfaExposure, useNow } from 'renderer/hooks';

/** The progress of the exposure of the guide cameras. Nothing if there is not one. */
export default function GfaExposureProgress() {
  const exposure = useGfaExposure();

  const isIntegrating = getGfaProgress(exposure, 0)?.isReading === false;
  const now = useNow(isIntegrating ? 200 : null);
  const progress = getGfaProgress(exposure, now);
  if (!progress) return null;

  return (
    <Stack direction='row' spacing={1.5} sx={{ alignItems: 'center' }}>
      <LinearProgress
        variant='determinate'
        aria-label='Exposure progress'
        value={progress.percent}
        sx={{ flexGrow: 1, opacity: progress.isReading ? 0.5 : 1 }}
      />
      {/* With a minimum width, so that the bar does not change its length. */}
      <Typography
        variant='caption'
        color='textSecondary'
        noWrap
        sx={{ flexShrink: 0, minWidth: 48 }}
      >
        {progress.label}
      </Typography>
    </Stack>
  );
}
