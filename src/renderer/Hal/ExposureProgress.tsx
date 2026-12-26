/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ExposureProgress.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, LinearProgress, Stack, Typography } from '@mui/material';
import React from 'react';
import { type ExposureState, getProgress, getTimeLeft } from './exposure';

interface ExposureProgressProps {
  label: string;
  state: ExposureState;
  /** When the time left started to count, in milliseconds. */
  since: number;
  /** Whether the time is counting down. */
  running: boolean;
  /** Whether the values are reliable. */
  current: boolean;
}

export default function ExposureProgress(props: ExposureProgressProps) {
  const { label, state, since, running, current } = props;

  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [running]);

  const left = running
    ? getTimeLeft(state.remaining, now - since)
    : state.remaining;

  return (
    <Stack direction='row' spacing={1.5} sx={{ alignItems: 'center' }}>
      <Typography variant='caption' color='textSecondary' sx={{ width: 56 }}>
        {label}
      </Typography>
      <Box sx={{ flexGrow: 1 }}>
        <LinearProgress
          aria-label={`${label} exposure`}
          variant={
            state.current > 0 || !current ? 'determinate' : 'indeterminate'
          }
          value={getProgress(left, state.total)}
        />
      </Box>
      <Typography
        variant='caption'
        sx={{
          whiteSpace: 'nowrap',
          color: current ? 'text.secondary' : 'text.disabled',
        }}
      >
        {`${Math.round(left)} s (${state.current}/${state.count})`}
      </Typography>
    </Stack>
  );
}
