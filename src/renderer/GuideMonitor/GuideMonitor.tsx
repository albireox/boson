/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: GuideMonitor.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  FormControlLabel,
  Switch,
  Typography,
  useTheme,
} from '@mui/material';
import React from 'react';
import {
  BosonHeader,
  SegmentedControl,
  WindowTitle,
} from 'renderer/components';
import type { Limits } from 'renderer/guiderStatus';
import { useIsCurrent, useNow, useStore } from 'renderer/hooks';
import Chart, { type Series } from './Chart';
import {
  getFieldMedians,
  getTimeLimits,
  type Offsets,
  TIME_RANGES,
  type TimeRange,
} from './iterations';
import useIterations from './useIterations';

// The limits of the plots are not smaller than these, in arcsec, so that the noise does
// not look like a problem. The scale is a factor.
const RMS_RANGE = { minimum: 0.5, isPositive: true };
const OFFSET_RANGE = { minimum: 0.5 };
const ROTATION_RANGE = { minimum: 10 };
const SCALE_RANGE = { minimum: 0.0002, centre: null };

/** The RMS and corrections of the guider during the night. */
export default function GuideMonitor() {
  const { palette } = useTheme();
  const isCurrent = useIsCurrent();
  const all = useIterations();
  const now = useNow(10_000);
  const [timeRange, setTimeRange] = React.useState<TimeRange>('all');

  const [showLimits, setShowLimits] = useStore<boolean>('guider.showRmsLimits');

  const timeLimits = getTimeLimits(all, timeRange, now);
  const iterations = all.filter(({ date }) => date >= timeLimits[0]);
  const last = iterations.at(-1);
  const medians = getFieldMedians(all).filter(
    ({ end }) => end >= timeLimits[0]
  );
  const changes = iterations.flatMap(({ field, date }, index) =>
    index > 0 && field !== iterations[index - 1].field ? date : []
  );

  const [rmsLimits] = useStore<Limits>('guider.limits.rms');
  const limits = [
    { value: rmsLimits.warning, color: palette.warning.main },
    { value: rmsLimits.error, color: palette.error.main },
  ];

  const common = {
    iterations,
    timeLimits,
    changes,
    current: isCurrent(last?.fit),
  };
  const getOffsetSeries = (axis: keyof Offsets): Series[] => [
    {
      id: 'measured',
      label: 'Measured',
      color: palette.text.primary,
      getValue: ({ measured }) => measured[axis],
      width: 1,
    },
    {
      id: 'applied',
      label: 'Applied',
      color: palette.info.main,
      getValue: ({ applied }) => applied?.[axis],
      mark: 'dots',
      size: 3,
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
        <WindowTitle sx={{ flexGrow: 1 }}>Guide monitor</WindowTitle>
        <Typography
          variant='caption'
          color='textSecondary'
          noWrap
          sx={{ pr: 1.5 }}
        >
          Exposure #{last?.exposure ?? '?'}, times in UTC
        </Typography>
        <Box sx={{ pr: 0.5 }}>
          <FormControlLabel
            label='RMS limits'
            control={
              <Switch
                checked={showLimits}
                onChange={(_, checked) => setShowLimits(checked)}
              />
            }
            slotProps={{ typography: { noWrap: true } }}
            sx={{ ml: 0, gap: 1 }}
          />
        </Box>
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
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gridTemplateRows:
            'minmax(0, 1.3fr) repeat(2, minmax(0, 1fr)) minmax(0, 1.2fr)',
          gap: 1.5,
          px: 2,
          py: 1.5,
          '& > :first-of-type, & > :last-of-type': { gridColumn: '1 / -1' },
        }}
      >
        <Chart
          {...common}
          title='Guide RMS'
          unit='″'
          decimals={3}
          // Both limits are always visible.
          range={
            showLimits ? { ...RMS_RANGE, minimum: rmsLimits.error } : RMS_RANGE
          }
          limits={showLimits ? limits : undefined}
          medians={medians}
          series={[
            {
              id: 'rms',
              label: 'Last',
              color: palette.info.main,
              getValue: ({ guideRms }) => guideRms,
              mark: 'dots',
            },
          ]}
        />
        <Chart
          {...common}
          title='RA'
          unit='″'
          decimals={2}
          range={OFFSET_RANGE}
          series={getOffsetSeries('ra')}
        />
        <Chart
          {...common}
          title='Dec'
          unit='″'
          decimals={2}
          range={OFFSET_RANGE}
          series={getOffsetSeries('dec')}
        />
        <Chart
          {...common}
          title='Rotation'
          unit='″'
          decimals={1}
          range={ROTATION_RANGE}
          series={getOffsetSeries('rot')}
        />
        <Chart
          {...common}
          title='Scale'
          decimals={6}
          range={SCALE_RANGE}
          series={[
            {
              id: 'scale',
              label: 'Measured',
              color: palette.text.primary,
              getValue: ({ scale }) => scale,
            },
          ]}
        />
        <Chart
          {...common}
          title='Fit RMS'
          unit='″'
          decimals={2}
          range={RMS_RANGE}
          series={[
            ...palette.guideCameras.map((color, index) => ({
              id: `gfa${index + 1}`,
              label: `GFA${index + 1}`,
              color,
              getValue: ({ cameraRms }: (typeof all)[number]) =>
                cameraRms[index],
              width: 1,
            })),
            {
              id: 'all',
              label: 'All',
              color: palette.text.primary,
              getValue: ({ fitRms }) => fitRms,
              width: 2,
            },
          ]}
        />
      </Box>
    </Box>
  );
}
