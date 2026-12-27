/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: AxisError.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography, useTheme } from '@mui/material';
import React from 'react';
import {
  BosonHeader,
  SegmentedControl,
  WindowTitle,
} from 'renderer/components';
import Chart, { type Series } from 'renderer/GuideMonitor/Chart';
import {
  getTimeLimits,
  type Iteration,
  TIME_RANGES,
  type TimeRange,
} from 'renderer/GuideMonitor/iterations';
import useIterations from 'renderer/GuideMonitor/useIterations';
import { useIsCurrent, useNow } from 'renderer/hooks';
import { getRunningMeans, MEAN_LENGTH } from './mean';

// In arcsec, as in STUI.
const LIMIT = 0.2;
const RANGE = { minimum: 0.5 };

const AXES = [
  { title: 'RA', getValue: ({ measured }: Iteration) => measured.ra },
  { title: 'Dec', getValue: ({ measured }: Iteration) => measured.dec },
];

/** The errors in RA and Dec measured by the guider, and their running means. */
export default function AxisError() {
  const { palette } = useTheme();
  const isCurrent = useIsCurrent();
  const all = useIterations();
  const now = useNow(10_000);
  const [timeRange, setTimeRange] = React.useState<TimeRange>('1');

  const timeLimits = getTimeLimits(all, timeRange, now);
  const iterations = all.filter(({ date }) => date >= timeLimits[0]);
  const last = iterations.at(-1);
  const changes = iterations.flatMap(({ field, date }, index) =>
    index > 0 && field !== iterations[index - 1].field ? date : []
  );
  // With all of them, so that they do not depend on the time range.
  const means = React.useMemo(
    () => AXES.map(({ getValue }) => getRunningMeans(all, getValue)),
    [all]
  );

  const getSeries = (index: number): Series[] => [
    {
      id: 'measured',
      label: 'Measured',
      color: palette.text.primary,
      getValue: AXES[index].getValue,
      mark: 'both',
      width: 0.75,
      size: 3,
    },
    {
      id: 'mean',
      label: `Mean of ${MEAN_LENGTH}`,
      color: palette.info.main,
      getValue: (iteration) => means[index].get(iteration),
      width: 2,
    },
  ];

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Axis error</WindowTitle>
        <Typography
          variant='caption'
          color='textSecondary'
          noWrap
          sx={{ pr: 1.5 }}
        >
          Times in UTC
        </Typography>
        <SegmentedControl
          label='Time range'
          options={TIME_RANGES}
          value={timeRange}
          onChange={(value) => setTimeRange(value as TimeRange)}
        />
      </BosonHeader>
      <Box
        sx={{
          flexGrow: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
          gap: 1.5,
          px: 2,
          py: 1.5,
        }}
      >
        {AXES.map(({ title }, index) => (
          <Chart
            key={title}
            title={title}
            unit='″'
            decimals={2}
            iterations={iterations}
            timeLimits={timeLimits}
            changes={changes}
            current={isCurrent(last?.fit)}
            range={RANGE}
            limits={[LIMIT, -LIMIT].map((value) => ({
              value,
              color: palette.error.main,
            }))}
            series={getSeries(index)}
          />
        ))}
      </Box>
    </Box>
  );
}
