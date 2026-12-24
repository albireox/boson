/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: BossMonitor.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Button, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { LineChart } from '@mui/x-charts/LineChart';
import { Eraser } from 'lucide-react';
import React from 'react';
import { BosonHeader } from 'renderer/Components';
import { useKeywords, useNow } from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';
import { getTimes, resample, TIME_RANGE } from './data';
import useSamples from './useSamples';

/** Enough for each to be a couple of pixels wide. */
const INTERVALS = 300;
const PRESSURE_THRESHOLD = 10;
/** The lines that are a reference and not a measurement. */
const DASHED = {
  '& .MuiLineChart-line[data-series$="nominal"], & .MuiLineChart-line[data-series="threshold"]':
    { strokeDasharray: '6 4' },
};

const formatTime = (time: Date) =>
  time.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

interface Series {
  id: string;
  label: string;
  data: (number | null)[];
  color: string;
}

function Chart(props: {
  title: string;
  times: Date[];
  min: number;
  max: number;
  series: Series[];
  grow: number;
}) {
  const { title, times, min, max, series, grow } = props;

  return (
    <Box
      sx={{
        flex: `${grow} 1 0`,
        minHeight: 170,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Typography variant='overline' color='text.secondary'>
        {title}
      </Typography>
      <Box sx={{ flexGrow: 1, minHeight: 0 }}>
        <LineChart
          skipAnimation
          grid={{ horizontal: true, vertical: true }}
          xAxis={[
            {
              data: times,
              scaleType: 'time',
              min: times.at(-1)!.getTime() - TIME_RANGE,
              max: times.at(-1),
              valueFormatter: formatTime,
            },
          ]}
          yAxis={[{ min, max, width: 40 }]}
          series={series.map(({ id, label, data, color }) => ({
            id,
            label,
            data,
            color,
            showMark: false,
            curve: 'linear',
          }))}
          margin={{ left: 0, right: 12, top: 8, bottom: 0 }}
          sx={DASHED}
        />
      </Box>
    </Box>
  );
}

/** The temperatures and pressure of the BOSS cameras in the last half an hour. */
export default function BossMonitor() {
  const keywords = useKeywords([
    'boss.SP1R0CCDTempNom',
    'boss.SP1B2CCDTempNom',
  ]);
  const red = useSamples('boss.SP1R0CCDTempRead');
  const blue = useSamples('boss.SP1B2CCDTempRead');
  const pressure = useSamples('boss.SP1SecondaryDewarPress');
  const [clearedAt, setClearedAt] = React.useState(0);
  const end = useNow(1000);
  const { palette } = useTheme();

  const times = getTimes(end, INTERVALS);
  const dates = times.map((time) => new Date(time));
  const values = (samples: typeof red) =>
    resample(samples, end, INTERVALS, clearedAt);
  const constant = (value: number | null) =>
    times.map((time) => (time >= clearedAt ? value : null));
  const nominal = (name: keyof typeof keywords) =>
    constant(getNumber(keywords[name]) ?? null);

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
        <Typography variant='h3' component='h1' noWrap>
          BOSS monitor
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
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
          gap: 1,
          px: 2,
          py: 1,
        }}
      >
        <Chart
          title='CCD temperature (°C)'
          grow={3}
          times={dates}
          min={-140}
          max={-90}
          series={[
            {
              id: 'r0',
              label: 'sp1r0',
              data: values(red),
              color: palette.error.main,
            },
            {
              id: 'b2',
              label: 'sp1b2',
              data: values(blue),
              color: palette.success.main,
            },
            {
              id: 'r0-nominal',
              label: 'sp1r0 nominal',
              data: nominal('boss.SP1R0CCDTempNom'),
              color: palette.error.main,
            },
            {
              id: 'b2-nominal',
              label: 'sp1b2 nominal',
              data: nominal('boss.SP1B2CCDTempNom'),
              color: palette.success.main,
            },
          ]}
        />
        <Chart
          title='LN2 pressure'
          grow={2}
          times={dates}
          min={0.1}
          max={10.5}
          series={[
            {
              id: 'pressure',
              label: 'sp1',
              data: values(pressure),
              color: palette.info.main,
            },
            {
              id: 'threshold',
              label: 'threshold',
              data: constant(PRESSURE_THRESHOLD),
              color: palette.text.secondary,
            },
          ]}
        />
      </Box>
    </Box>
  );
}
