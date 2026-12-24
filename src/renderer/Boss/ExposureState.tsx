/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ExposureState.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, LinearProgress, Typography } from '@mui/material';
import { useIsCurrent, useKeyword, useNow } from 'renderer/hooks';
import { getExposureProgress } from './status';

export default function ExposureState() {
  const keyword = useKeyword('boss.exposureState');
  const current = useIsCurrent()(keyword);

  const counting = getExposureProgress(keyword?.values, 0).counting;
  const now = useNow(counting ? 100 : null);
  const { label, paused, timed, percent, remaining } = getExposureProgress(
    keyword?.values,
    keyword ? (now - keyword.date) / 1000 : 0
  );

  return (
    <Box
      sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 24 }}
    >
      <Typography
        variant='body2'
        sx={{
          fontFamily: 'fontFamilyMono',
          color: !current
            ? 'text.disabled'
            : paused
              ? 'warning.main'
              : 'text.primary',
        }}
      >
        {label}
      </Typography>
      {timed && (
        <>
          <LinearProgress
            variant='determinate'
            aria-label='Exposure progress'
            value={percent}
            sx={{
              flexGrow: 1,
              '& .MuiLinearProgress-bar': { transition: 'none' },
            }}
          />
          <Typography variant='caption' color='text.secondary' noWrap>
            {remaining.toFixed(1)} sec
          </Typography>
        </>
      )}
    </Box>
  );
}
