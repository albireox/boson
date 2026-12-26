/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: BossMonitor.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { LineChart } from '@mui/x-charts/LineChart';
import { Eraser } from 'lucide-react';
import React from 'react';
import {
  BosonHeader,
  ObservatoryWindow,
  Value,
  WindowTitle,
} from 'renderer/components';
import { useIsCurrent, useKeywords, useNow, useStore } from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';
import { getRange, getTimes, resample } from './data';
import useSamples from './useSamples';

/** Enough for each to be a couple of pixels wide. */
const INTERVALS = 300;
/** The reference line in STUI. */
const PRESSURE_REFERENCE = 10;
/** The usual ranges. They grow if there are values out of them. */
const TEMPERATURE_RANGE = [-140, -90] as const;
const PRESSURE_RANGE = [0, 12] as const;

/** The lines that are a reference and not a measurement. */
const DASHED = {
  '& .MuiLineChart-line[data-series$="reference"]': { strokeDasharray: '6 4' },
};

/** In UTC, as in the log. */
const formatTime = (time: Date) => time.toISOString().slice(11, 16);

interface Series {
  id: string;
  label: string;
  data: (number | null)[];
  color: string;
  /** The last value, and whether it is reliable. */
  value: number | undefined;
  current: boolean;
  /** A constant value to compare with. */
  reference: { label: string; value: number | undefined };
}

interface ChartProps {
  title: string;
  unit: string;
  decimals: number;
  times: Date[];
  /** How much time is plotted, in milliseconds. */
  duration: number;
  /** Until when the lines have been cleared. */
  clearedAt: number;
  range: readonly [number, number];
  step: number;
  series: Series[];
  grow: number;
}

function Chart(props: ChartProps) {
  const { title, unit, decimals, times, duration, clearedAt, series, grow } =
    props;
  const format = (value: number | null | undefined) =>
    value == null ? '?' : value.toFixed(decimals);

  const [min, max] = getRange(
    props.range,
    series.flatMap(({ data, reference }) => [...data, reference.value ?? null]),
    props.step
  );

  return (
    <Paper
      component='section'
      aria-label={title}
      variant='outlined'
      sx={{
        flex: `${grow} 1 0`,
        minHeight: 180,
        display: 'flex',
        flexDirection: 'column',
        pt: 1,
        pb: 0.5,
      }}
    >
      <Stack
        direction='row'
        sx={{
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          columnGap: 2,
          px: 2,
        }}
      >
        <Typography variant='h6' component='h2'>
          {title}
        </Typography>
        {/* The legend, with the last values. */}
        <Stack direction='row' sx={{ flexWrap: 'wrap', columnGap: 2.5 }}>
          {series.map(({ id, label, color, value, current, reference }) => (
            <Stack
              key={id}
              direction='row'
              spacing={0.75}
              sx={{ alignItems: 'center' }}
            >
              <Box
                aria-hidden
                sx={{ width: 12, height: 2, bgcolor: color, borderRadius: 1 }}
              />
              <Typography variant='body2' color='textSecondary'>
                {label}
              </Typography>
              <Value current={current}>
                {format(value)}
                {value !== undefined && ` ${unit}`}
              </Value>
              <Typography variant='caption' color='textSecondary'>
                ({reference.label} {format(reference.value)})
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Stack>
      <Box sx={{ flexGrow: 1, minHeight: 0 }}>
        <LineChart
          skipAnimation
          hideLegend
          grid={{ horizontal: true }}
          xAxis={[
            {
              data: times,
              scaleType: 'time',
              min: times.at(-1)!.getTime() - duration,
              max: times.at(-1),
              valueFormatter: formatTime,
            },
          ]}
          yAxis={[{ min, max, width: 44 }]}
          series={series.flatMap(({ id, label, data, color, reference }) => [
            {
              id,
              label,
              data,
              color,
              showMark: false,
              curve: 'linear' as const,
              valueFormatter: format,
            },
            {
              id: `${id}-reference`,
              label: `${label} ${reference.label}`,
              data: times.map((time) =>
                time.getTime() >= clearedAt ? (reference.value ?? null) : null
              ),
              color,
              showMark: false,
              curve: 'linear' as const,
              valueFormatter: format,
            },
          ])}
          margin={{ left: 4, right: 16, top: 10, bottom: 0 }}
          sx={DASHED}
        />
      </Box>
    </Paper>
  );
}

/** The temperatures and pressure of the BOSS cameras over time. */
function BossMonitorView() {
  const keywords = useKeywords([
    'boss.SP1R0CCDTempRead',
    'boss.SP1R0CCDTempNom',
    'boss.SP1B2CCDTempRead',
    'boss.SP1B2CCDTempNom',
    'boss.SP1SecondaryDewarPress',
  ]);
  const isCurrent = useIsCurrent();
  const [minutes] = useStore<number>('bossMonitor.minutes');
  const duration = minutes * 60_000;
  const red = useSamples('boss.SP1R0CCDTempRead', duration);
  const blue = useSamples('boss.SP1B2CCDTempRead', duration);
  const pressure = useSamples('boss.SP1SecondaryDewarPress', duration);
  const [clearedAt, setClearedAt] = React.useState(0);
  const end = useNow(1000);
  const { palette } = useTheme();

  const times = getTimes(end, duration, INTERVALS).map(
    (time) => new Date(time)
  );
  const getSeries = (
    name: keyof typeof keywords,
    samples: typeof red
  ): Pick<Series, 'id' | 'data' | 'value' | 'current'> => ({
    id: name.replace('boss.', ''),
    data: resample(samples, end, duration, INTERVALS, clearedAt),
    value: getNumber(keywords[name]),
    current: isCurrent(keywords[name]),
  });

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>BOSS monitor</WindowTitle>
        <Typography variant='caption' color='textSecondary' sx={{ pr: 1 }}>
          UTC
        </Typography>
        <Button
          size='small'
          startIcon={<Eraser size={14} />}
          onClick={() => setClearedAt(Date.now())}
        >
          Clear
        </Button>
      </BosonHeader>

      <Box
        sx={{
          flexGrow: 1,
          minHeight: 0,
          overflow: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          px: 2,
          py: 1.5,
        }}
      >
        <Chart
          title='CCD temperature'
          unit='°C'
          decimals={1}
          grow={3}
          times={times}
          duration={duration}
          clearedAt={clearedAt}
          range={TEMPERATURE_RANGE}
          step={10}
          series={[
            {
              ...getSeries('boss.SP1R0CCDTempRead', red),
              label: 'sp1r0',
              color: palette.redCamera.main,
              reference: {
                label: 'nominal',
                value: getNumber(keywords['boss.SP1R0CCDTempNom']),
              },
            },
            {
              ...getSeries('boss.SP1B2CCDTempRead', blue),
              label: 'sp1b2',
              color: palette.blueCamera.main,
              reference: {
                label: 'nominal',
                value: getNumber(keywords['boss.SP1B2CCDTempNom']),
              },
            },
          ]}
        />
        <Chart
          title='LN2 pressure'
          unit='psi'
          decimals={0}
          grow={2}
          times={times}
          duration={duration}
          clearedAt={clearedAt}
          range={PRESSURE_RANGE}
          step={2}
          series={[
            {
              ...getSeries('boss.SP1SecondaryDewarPress', pressure),
              label: 'sp1',
              color: palette.text.primary,
              reference: { label: 'reference', value: PRESSURE_REFERENCE },
            },
          ]}
        />
      </Box>
    </>
  );
}

/** At LCO the spectrograph is controlled by `yao`, which has other keywords. */
export default function BossMonitor() {
  return (
    <ObservatoryWindow title='BOSS monitor' observatory='APO'>
      <BossMonitorView />
    </ObservatoryWindow>
  );
}
