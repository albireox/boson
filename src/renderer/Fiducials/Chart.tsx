/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Chart.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Paper, Stack, Typography, useTheme } from '@mui/material';
import { ChartsContainer } from '@mui/x-charts/ChartsContainer';
import { ChartsGrid } from '@mui/x-charts/ChartsGrid';
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine';
import { ChartsTooltip } from '@mui/x-charts/ChartsTooltip';
import { ChartsXAxis } from '@mui/x-charts/ChartsXAxis';
import { ChartsYAxis } from '@mui/x-charts/ChartsYAxis';
import { ScatterPlot } from '@mui/x-charts/ScatterChart';
import { StatusBadge, Value } from 'renderer/components';
import {
  type Axis,
  type Crossing,
  formatArcsec,
  formatPosition,
  formatTicks,
  formatTime,
  getErrorRange,
  getPositionRange,
  isProblem,
  type Result,
} from './crossings';
import { RESULTS } from './results';

/** With the default rendering WebKit sometimes draws the dashes with other colour. */
const DASHED = {
  strokeDasharray: '6 4',
  shapeRendering: 'geometricPrecision',
} as const;

export type XAxis = 'time' | 'position';

function getBadge(last: Crossing | undefined, isCorrecting?: boolean) {
  if (last && isProblem(last.result)) {
    return <StatusBadge text={RESULTS[last.result].text} color='error' />;
  }
  if (isCorrecting === undefined) return null;
  return isCorrecting ? (
    <StatusBadge text='Correcting' color='success' />
  ) : (
    <StatusBadge text='Not correcting' />
  );
}

interface ChartProps {
  axis: Axis;
  crossings: Crossing[];
  xAxis: XAxis;
  timeRange: [number, number];
  /** Where the axis is now, in degrees. */
  position?: number;
  /** Whether the MCP corrects the errors now. */
  isCorrecting?: boolean;
  /** The largest error that it corrects, in ticks. */
  limit?: number;
}

/** The errors of an axis. */
export default function Chart(props: ChartProps) {
  const { axis, crossings, xAxis, timeRange, position, isCorrecting, limit } =
    props;
  const theme = useTheme();

  const last = crossings.at(-1);
  const isTime = xAxis === 'time';
  const plotted = crossings.filter(
    (crossing) =>
      crossing.error !== undefined &&
      crossing.position !== undefined &&
      (!isTime || crossing.date >= timeRange[0])
  );
  const [min, max] = isTime
    ? timeRange
    : getPositionRange([...plotted.map((item) => item.position), position]);
  const errorRange = getErrorRange(plotted);

  const tickLabelStyle = {
    fontFamily: theme.typography.fontFamilyMono,
    fontSize: 11,
  };
  const series = (Object.keys(RESULTS) as Result[]).flatMap((result) => {
    const items = plotted.filter((crossing) => crossing.result === result);
    if (items.length === 0) return [];
    return {
      type: 'scatter' as const,
      id: result,
      label: RESULTS[result].text,
      data: items.map(({ id, date, position: x, error }) => ({
        id,
        x: isTime ? date : x!,
        y: error!,
      })),
      markerSize: 3,
      color: RESULTS[result].getColor(theme),
      valueFormatter: (_: unknown, { dataIndex }: { dataIndex: number }) => {
        const item = items[dataIndex];
        if (!item) return null;
        return [
          `${formatTime(item.date)} UTC`,
          `#${item.index} at ${formatPosition(item.position)}`,
          `${formatTicks(item.error)} ticks (${formatArcsec(item.error!, axis)})`,
        ].join(', ');
      },
    };
  });

  return (
    <Paper
      component='section'
      aria-label={axis.title}
      variant='outlined'
      sx={{
        flex: '1 1 0',
        minHeight: 140,
        display: 'flex',
        flexDirection: 'column',
        pt: 0.75,
      }}
    >
      <Stack
        direction='row'
        spacing={1.5}
        sx={{ alignItems: 'center', px: 2, minHeight: 26 }}
      >
        <Typography variant='h6' component='h2'>
          {axis.title}
        </Typography>
        {getBadge(last, isCorrecting)}
        {last && (
          <Stack
            direction='row'
            spacing={1.5}
            sx={{
              flexGrow: 1,
              justifyContent: 'flex-end',
              whiteSpace: 'nowrap',
            }}
          >
            <Value>
              #{last.index} {formatPosition(last.position)}
            </Value>
            {last.error !== undefined && (
              <Value severity={isProblem(last.result) ? 'error' : 'normal'}>
                {formatTicks(last.error)} ({formatArcsec(last.error, axis)})
              </Value>
            )}
          </Stack>
        )}
      </Stack>
      <Box sx={{ flexGrow: 1, minHeight: 0, position: 'relative' }}>
        <ChartsContainer
          skipAnimation
          margin={{ top: 8, right: 20, bottom: 0, left: 0 }}
          series={series}
          xAxis={[
            {
              scaleType: isTime ? 'utc' : 'linear',
              min,
              max,
              height: 24,
              tickLabelStyle,
              valueFormatter: (value: number | Date) =>
                isTime
                  ? formatTime(Number(value)).slice(0, 5)
                  : `${Number(value)}°`,
            },
          ]}
          yAxis={[
            {
              min: errorRange[0],
              max: errorRange[1],
              label: 'Ticks',
              width: 74,
              tickLabelStyle,
              tickNumber: 5,
              valueFormatter: String,
            },
          ]}
        >
          <ChartsGrid horizontal />
          <ChartsReferenceLine
            y={0}
            lineStyle={{ stroke: theme.palette.text.disabled }}
          />
          {limit !== undefined &&
            limit < errorRange[1] &&
            [-limit, limit].map((y) => (
              <ChartsReferenceLine
                key={y}
                y={y}
                lineStyle={{
                  stroke: theme.palette.error.main,
                  ...DASHED,
                }}
              />
            ))}
          {!isTime && position !== undefined && (
            <ChartsReferenceLine
              x={position}
              lineStyle={{
                stroke: theme.palette.text.secondary,
                ...DASHED,
              }}
            />
          )}
          <ScatterPlot />
          <ChartsXAxis />
          <ChartsYAxis />
          <ChartsTooltip trigger='item' />
        </ChartsContainer>
        {plotted.length === 0 && (
          <Typography
            variant='body2'
            color='textSecondary'
            sx={{
              position: 'absolute',
              top: '20%',
              // In the middle of the plot, without the labels at the left.
              left: '55%',
              transform: 'translateX(-50%)',
              px: 1,
              bgcolor: 'background.paper',
            }}
          >
            No fiducials crossed
          </Typography>
        )}
      </Box>
    </Paper>
  );
}
