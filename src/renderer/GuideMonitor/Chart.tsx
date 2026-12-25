/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: Chart.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Paper,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { ChartsAxisHighlight } from '@mui/x-charts/ChartsAxisHighlight';
import { ChartsClipPath } from '@mui/x-charts/ChartsClipPath';
import { ChartsContainer } from '@mui/x-charts/ChartsContainer';
import { ChartsGrid } from '@mui/x-charts/ChartsGrid';
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine';
import { ChartsTooltip } from '@mui/x-charts/ChartsTooltip';
import { ChartsXAxis } from '@mui/x-charts/ChartsXAxis';
import { ChartsYAxis } from '@mui/x-charts/ChartsYAxis';
import { useXScale, useYScale } from '@mui/x-charts/hooks';
import React from 'react';
import { Value } from 'renderer/components';
import {
  type FieldMedian,
  getRange,
  hasGap,
  type Iteration,
  type Range,
} from './iterations';

/** The UTC time. */
const formatTime = (date: number) => new Date(date).toISOString().slice(11, 19);

export interface Series {
  id: string;
  label: string;
  color: string;
  getValue: (iteration: Iteration) => number | undefined;
  /** How to draw it. By default it is a line. */
  mark?: 'line' | 'dots' | 'both';
  /** The width of the line. */
  width?: number;
  /** The diameter of the dots. */
  size?: number;
}

interface MarksProps {
  iterations: readonly Iteration[];
  series: Series;
  range: Range;
}

/**
 * The values of a series. There can be thousands, so all of them are in one or two
 * elements. The lines are interrupted when the guider stops, and those out of the range
 * are triangles at the border.
 */
function Marks({ iterations, series, range }: MarksProps) {
  const { color, getValue, mark = 'line', width = 1.25, size = 4 } = series;
  const xScale = useXScale<'utc'>();
  const yScale = useYScale<'linear'>();

  let line = '';
  let dots = '';
  let outside = '';
  let previous: Iteration | undefined;
  for (const iteration of iterations) {
    const value = getValue(iteration);
    if (value === undefined) {
      previous = undefined;
      continue;
    }
    const x = xScale(iteration.date)!.toFixed(1);
    const y = yScale(value).toFixed(1);
    line += `${previous && !hasGap(previous, iteration) ? 'L' : 'M'}${x} ${y}`;
    previous = iteration;

    const isAbove = value > range[1];
    if (isAbove || value < range[0]) {
      const border = yScale(range[isAbove ? 1 : 0]);
      outside += `M${x} ${border}l-4 ${isAbove ? 7 : -7}h8z`;
    } else {
      dots += `M${x} ${y}h0`;
    }
  }

  return (
    <g pointerEvents='none' fill='none' stroke={color} strokeLinecap='round'>
      {mark !== 'dots' && (
        <path d={line} strokeWidth={width} strokeLinejoin='round' />
      )}
      {mark !== 'line' && <path d={dots} strokeWidth={size} />}
      <path d={outside} fill={color} stroke='none' />
    </g>
  );
}

/** The median of each field, as a line for the time that it was observed. */
function Medians({
  medians,
  color,
}: {
  medians: FieldMedian[];
  color: string;
}) {
  const xScale = useXScale<'utc'>();
  const yScale = useYScale<'linear'>();
  const path = medians.map(({ start, end, median }) => {
    const x = xScale(start)!;
    // Visible even if there is only one point.
    const width = Math.max(xScale(end)! - x, 6);
    return `M${x} ${yScale(median)}h${width}`;
  });
  return (
    <path
      d={path.join('')}
      stroke={color}
      strokeWidth={2.5}
      pointerEvents='none'
    />
  );
}

/** What identifies a series in the plot. */
function Mark({ color, mark = 'line', width = 1.25 }: Partial<Series>) {
  return (
    <svg width={14} height={8} aria-hidden>
      {mark !== 'dots' && (
        <path d='M0 4h14' stroke={color} strokeWidth={Math.max(width, 1.5)} />
      )}
      {mark !== 'line' && <circle cx={7} cy={4} r={2.5} fill={color} />}
    </svg>
  );
}

interface LegendItemProps {
  label: string;
  value: string;
  current: boolean;
  children: React.ReactNode;
}

function LegendItem({ label, value, current, children }: LegendItemProps) {
  return (
    <Stack direction='row' spacing={0.625} sx={{ alignItems: 'center' }}>
      {children}
      <Typography variant='body2' color='textSecondary' noWrap>
        {label}
      </Typography>
      <Value current={current} sx={{ whiteSpace: 'nowrap' }}>
        {value}
      </Value>
    </Stack>
  );
}

interface ChartProps {
  title: string;
  unit?: string;
  decimals: number;
  /** Those in the time range, oldest first. */
  iterations: Iteration[];
  timeLimits: Range;
  /** When the configuration changed. */
  changes: number[];
  /** Those drawn later are over the previous ones. */
  series: Series[];
  range: Parameters<typeof getRange>[1];
  medians?: FieldMedian[];
  limits?: { value: number; color: string }[];
  /** Whether the last iteration is from the current connection. */
  current: boolean;
}

/** One of the plots, with the last values in its title. */
function Chart(props: ChartProps) {
  const { title, unit = '', decimals, iterations, series, medians } = props;
  const { current, timeLimits, changes, limits = [] } = props;
  const theme = useTheme();
  const clipId = React.useId();

  const format = (value: number | null | undefined) =>
    // Without the sign of the zero.
    value == null
      ? '-'
      : `${(Number(value.toFixed(decimals)) + 0).toFixed(decimals)}${unit}`;
  const values = iterations.flatMap((iteration) =>
    series.map(({ getValue }) => getValue(iteration))
  );
  const range = getRange(values, props.range);
  const isEmpty = values.every((value) => value === undefined);
  const numOutside = iterations.filter((iteration) =>
    series.some(({ getValue }) => {
      const value = getValue(iteration);
      return value !== undefined && (value < range[0] || value > range[1]);
    })
  ).length;
  const last = iterations.at(-1);

  const tickLabelStyle = {
    fontFamily: theme.typography.fontFamilyMono,
    fontSize: 11,
  };

  return (
    <Paper
      component='section'
      aria-label={title}
      variant='outlined'
      sx={{
        minWidth: 0,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        pt: 0.75,
      }}
    >
      <Stack
        direction='row'
        sx={{ alignItems: 'center', columnGap: 1.5, px: 2, minHeight: 24 }}
      >
        <Typography variant='h6' component='h2' noWrap sx={{ flexShrink: 0 }}>
          {title}
        </Typography>
        <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex' }}>
          {numOutside > 0 && (
            <Tooltip title='Exposures with values out of the range of the plot'>
              <Typography variant='caption' color='textSecondary' noWrap>
                ▲ {numOutside}
              </Typography>
            </Tooltip>
          )}
        </Box>
        {series.map((item) => (
          <LegendItem
            key={item.id}
            label={item.label}
            value={last ? format(item.getValue(last)) : '?'}
            current={current}
          >
            <Mark {...item} />
          </LegendItem>
        ))}
        {medians && (
          <LegendItem
            label='Median'
            value={
              last
                ? format(
                    medians.find(({ field }) => field === last.field)?.median
                  )
                : '?'
            }
            current={current}
          >
            <Mark color={theme.palette.text.primary} width={2.5} />
          </LegendItem>
        )}
      </Stack>
      <Box sx={{ flexGrow: 1, minHeight: 0, position: 'relative' }}>
        <ChartsContainer
          skipAnimation
          margin={{ top: 8, right: 20, bottom: 0, left: 0 }}
          // Used for the tooltip. `Marks` draws them.
          series={series.map(({ id, label, color, getValue }) => ({
            type: 'line' as const,
            id,
            label,
            color,
            data: iterations.map((item) => getValue(item) ?? null),
            valueFormatter: format,
          }))}
          xAxis={[
            {
              scaleType: 'utc',
              data: iterations.map(({ date }) => date),
              min: timeLimits[0],
              max: timeLimits[1],
              // The library removes the labels if this is smaller.
              height: 24,
              tickLabelStyle,
              valueFormatter: (value: number | Date, { location }) => {
                const time = formatTime(Number(value));
                if (location !== 'tooltip') return time.slice(0, 5);
                const exposure = iterations.find(
                  ({ date }) => date === Number(value)
                )?.exposure;
                return `${time} UTC, exposure #${exposure ?? '?'}`;
              },
            },
          ]}
          yAxis={[
            {
              min: range[0],
              max: range[1],
              width: 58,
              tickLabelStyle,
              tickNumber: 4,
              valueFormatter: (value: number) => `${value}${unit}`,
            },
          ]}
        >
          <ChartsGrid horizontal />
          {changes.map((date) => (
            <ChartsReferenceLine
              key={date}
              x={date}
              lineStyle={{ stroke: theme.palette.divider }}
            />
          ))}
          {!props.range.isPositive && props.range.centre !== null && (
            <ChartsReferenceLine
              y={0}
              lineStyle={{ stroke: theme.palette.text.disabled }}
            />
          )}
          <ChartsClipPath id={clipId} />
          <g clipPath={`url(#${clipId})`}>
            {series.map((item) => (
              <Marks
                key={item.id}
                iterations={iterations}
                series={item}
                range={range}
              />
            ))}
            {/* Over the points, which would hide them. */}
            {limits.map(({ value, color }) => (
              <ChartsReferenceLine
                key={value}
                y={value}
                lineStyle={{
                  stroke: color,
                  strokeDasharray: '6 4',
                  strokeWidth: 1.5,
                  shapeRendering: 'geometricPrecision',
                }}
              />
            ))}
            {medians && (
              <Medians medians={medians} color={theme.palette.text.primary} />
            )}
          </g>
          <ChartsXAxis />
          <ChartsYAxis />
          <ChartsAxisHighlight x='line' />
          <ChartsTooltip trigger='axis' />
        </ChartsContainer>
        {isEmpty && (
          <Typography
            variant='body2'
            color='textSecondary'
            noWrap
            sx={{
              position: 'absolute',
              top: '25%',
              // In the middle of the plot, without the labels at the left.
              left: '55%',
              transform: 'translateX(-50%)',
              px: 1,
              bgcolor: 'background.paper',
            }}
          >
            No guider data
          </Typography>
        )}
      </Box>
    </Paper>
  );
}

export default React.memo(Chart);
