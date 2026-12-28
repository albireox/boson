/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-27
 *  @Filename: NightPlot.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Paper, Stack, Typography, useTheme } from '@mui/material';
import { ChartsAxisHighlight } from '@mui/x-charts/ChartsAxisHighlight';
import { ChartsContainer } from '@mui/x-charts/ChartsContainer';
import { ChartsGrid } from '@mui/x-charts/ChartsGrid';
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine';
import { ChartsTooltip } from '@mui/x-charts/ChartsTooltip';
import { ChartsXAxis } from '@mui/x-charts/ChartsXAxis';
import { ChartsYAxis } from '@mui/x-charts/ChartsYAxis';
import { useDrawingArea, useXScale } from '@mui/x-charts/hooks';
import { LinePlot } from '@mui/x-charts/LineChart';
import React from 'react';
import { formatUtc, getDarkness, type Night, TWILIGHTS } from './night';

const MOON_DASH = '5 3';
/** The opacity of the lightest part, over the panel. */
const MAX_OPACITY = 0.16;

const formatAltitude = (value: number | null) =>
  value === null ? '-' : `${value.toFixed(0)}°`;

/** The background, which is darker as the Sun goes down. */
function Darkness({ night }: { night: Night }) {
  const { palette } = useTheme();
  const { top, height } = useDrawingArea();
  const xScale = useXScale<'utc'>();
  const isDark = palette.mode === 'dark';

  return getDarkness(night).map(({ start, end, level }) => {
    const darkness = level / (TWILIGHTS.length + 1);
    const x = xScale(start * 1000)!;
    return (
      <rect
        key={start}
        x={x}
        y={top}
        width={xScale(end * 1000)! - x}
        height={height}
        fill={palette.text.primary}
        // In the dark mode the light is what is added to the background.
        opacity={MAX_OPACITY * (isDark ? 1 - darkness : darkness)}
      />
    );
  });
}

function LegendItem({ label, dash }: { label: string; dash?: string }) {
  return (
    <Stack direction='row' spacing={0.75} sx={{ alignItems: 'center' }}>
      <Box
        component='svg'
        aria-hidden
        sx={{ width: 20, height: 8, color: 'text.primary' }}
      >
        <path
          d='M0 4h20'
          stroke='currentColor'
          strokeWidth={1.5}
          strokeDasharray={dash}
        />
      </Box>
      <Typography variant='body2' color='textSecondary'>
        {label}
      </Typography>
    </Stack>
  );
}

interface NightPlotProps {
  night: Night;
  /** UNIX time, in seconds. */
  now: number;
}

/** The altitude of the Sun and the Moon during a night. */
function NightPlot({ night, now }: NightPlotProps) {
  const { palette, typography } = useTheme();
  const { samples } = night;
  const tickLabelStyle = {
    fontFamily: typography.fontFamilyMono,
    fontSize: 11,
  };

  return (
    <Paper
      component='section'
      aria-label='Altitude'
      variant='outlined'
      sx={{
        minWidth: 0,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        pb: 0.5,
      }}
    >
      <Stack
        direction='row'
        sx={{ alignItems: 'center', columnGap: 2, px: 2, minHeight: 38 }}
      >
        <Typography variant='h6' component='h2' sx={{ flexGrow: 1 }}>
          Altitude
        </Typography>
        <LegendItem label='Sun' />
        <LegendItem label='Moon' dash={MOON_DASH} />
      </Stack>
      <Box
        sx={{
          flexGrow: 1,
          minHeight: 0,
          '& .MuiLineChart-line[data-series="moon"]': {
            strokeDasharray: MOON_DASH,
          },
          '& .MuiLineChart-line': { strokeWidth: 1.5 },
        }}
      >
        <ChartsContainer
          skipAnimation
          margin={{ top: 8, right: 20, bottom: 0, left: 0 }}
          series={(['sun', 'moon'] as const).map((body) => ({
            type: 'line' as const,
            id: body,
            label: body === 'sun' ? 'Sun' : 'Moon',
            color: palette.text.primary,
            data: samples.map((sample) => sample[body]),
            showMark: false,
            curve: 'linear' as const,
            valueFormatter: formatAltitude,
          }))}
          xAxis={[
            {
              scaleType: 'utc',
              data: samples.map(({ time }) => time * 1000),
              min: night.start * 1000,
              max: night.end * 1000,
              // The library removes the labels if this is smaller.
              height: 24,
              tickLabelStyle,
              valueFormatter: (value: number | Date, { location }) => {
                const time = formatUtc(Number(value) / 1000);
                return location === 'tooltip' ? `${time} UTC` : time;
              },
            },
          ]}
          yAxis={[
            {
              min: -90,
              max: 90,
              width: 44,
              tickLabelStyle,
              tickInterval: [-90, -60, -30, 0, 30, 60, 90],
              valueFormatter: (value: number) => `${value}°`,
            },
          ]}
        >
          <Darkness night={night} />
          <ChartsGrid horizontal />
          <ChartsReferenceLine
            y={0}
            lineStyle={{ stroke: palette.text.secondary }}
          />
          <LinePlot />
          {now >= night.start && now <= night.end && (
            <ChartsReferenceLine
              x={now * 1000}
              label='Now'
              labelAlign='start'
              labelStyle={{ ...tickLabelStyle, fill: palette.info.main }}
              lineStyle={{ stroke: palette.info.main, strokeWidth: 1.5 }}
            />
          )}
          <ChartsXAxis />
          <ChartsYAxis />
          <ChartsAxisHighlight x='line' />
          <ChartsTooltip trigger='axis' />
        </ChartsContainer>
      </Box>
    </Paper>
  );
}

export default React.memo(NightPlot);
