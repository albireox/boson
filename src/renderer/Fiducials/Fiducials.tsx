/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Fiducials.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { Eraser, RefreshCw } from 'lucide-react';
import React from 'react';
import {
  BosonHeader,
  CommandIconButton,
  ObservatoryWindow,
  SegmentedControl,
  WindowTitle,
} from 'renderer/components';
import { useIsCurrent, useKeywords, useNow } from 'renderer/hooks';
import { getFlag, getNumber, getString } from 'renderer/keywords';
import { STATUS_COMMAND } from 'renderer/plc';
import Chart, { type XAxis } from './Chart';
import { AXES, getTimeRange } from './crossings';
import CrossingsTable from './CrossingsTable';
import useCrossings from './useCrossings';

const X_AXES = { time: 'Time', position: 'Position' };
const FILTERS = {
  all: 'All',
  ...Object.fromEntries(AXES.map(({ id, label }) => [id, label])),
};

const KEYWORDS = [
  'mcp.altMsOn',
  'mcp.azFiducialVersion',
  'mcp.azMsOn',
  'mcp.goodFiducialVersions',
  'mcp.msOnMaxCorrection',
  'mcp.rotMsOn',
  'tcc.AxePos',
] as const;

/** The version of the table with the positions of the fiducials. */
function Version({ keywords }: { keywords: ReturnType<typeof useStatus> }) {
  if (getFlag(keywords['mcp.goodFiducialVersions']) === false) {
    return (
      <Typography variant='body2' sx={{ color: 'warning.main' }}>
        The axes have different versions of the table
      </Typography>
    );
  }
  const version = getString(keywords['mcp.azFiducialVersion']);
  if (!version) return null;
  return (
    <Typography variant='caption' color='textSecondary' noWrap>
      Table {version}
    </Typography>
  );
}

const useStatus = () => useKeywords(KEYWORDS);

function FiducialsView() {
  const keywords = useStatus();
  const isCurrent = useIsCurrent();
  const all = useCrossings();
  const now = useNow(10_000);
  const [xAxis, setXAxis] = React.useState<XAxis>('time');
  const [filter, setFilter] = React.useState('all');
  /** The last one that is hidden. */
  const [clearedId, setClearedId] = React.useState(0);

  const byAxis = AXES.map((axis) => ({
    axis,
    crossings: all[axis.id].filter(({ id }) => id > clearedId),
  }));
  const crossings = byAxis
    .flatMap((item) => item.crossings)
    .sort((a, b) => a.id - b.id);
  const listed = crossings.filter(
    ({ axis }) => filter === 'all' || axis === filter
  );
  const timeRange = getTimeRange(crossings, now);

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Fiducials</WindowTitle>
        <SegmentedControl
          label='Horizontal axis of the plots'
          options={X_AXES}
          value={xAxis}
          onChange={(value) => setXAxis(value as XAxis)}
        />
        <Button
          size='small'
          startIcon={<Eraser size={14} />}
          disabled={crossings.length === 0}
          onClick={() => setClearedId(crossings.at(-1)?.id ?? 0)}
        >
          Clear
        </Button>
        <CommandIconButton
          Icon={RefreshCw}
          label='Update the status'
          runningLabel='Updating the status'
          command={STATUS_COMMAND}
        />
      </BosonHeader>
      <Box
        sx={{
          flexGrow: 1,
          minHeight: 0,
          display: 'flex',
          gap: 1.5,
          px: 2,
          py: 1.5,
        }}
      >
        <Stack spacing={1.5} sx={{ flex: '1 1 0', minWidth: 0 }}>
          {byAxis.map(({ axis, crossings: axisCrossings }, index) => {
            const msOn = keywords[`mcp.${axis.id}MsOn`];
            const position = keywords['tcc.AxePos'];
            return (
              <Chart
                key={axis.id}
                axis={axis}
                crossings={axisCrossings}
                xAxis={xAxis}
                timeRange={timeRange}
                position={
                  isCurrent(position) ? getNumber(position, index) : undefined
                }
                isCorrecting={isCurrent(msOn) ? getFlag(msOn) : undefined}
                limit={getNumber(keywords['mcp.msOnMaxCorrection'], index)}
              />
            );
          })}
        </Stack>
        <Paper
          component='section'
          aria-label='Crossings'
          variant='outlined'
          sx={{
            flexShrink: 0,
            width: 500,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <Stack
            direction='row'
            spacing={1.5}
            sx={{ alignItems: 'center', px: 1.25, py: 0.75 }}
          >
            <SegmentedControl
              label='Axis'
              options={FILTERS}
              value={filter}
              onChange={setFilter}
            />
            <Box sx={{ flexGrow: 1, textAlign: 'right', minWidth: 0 }}>
              <Version keywords={keywords} />
            </Box>
          </Stack>
          {listed.length > 0 ? (
            <CrossingsTable crossings={listed} />
          ) : (
            <Typography
              variant='body2'
              color='textSecondary'
              sx={{ m: 'auto', px: 3, textAlign: 'center' }}
            >
              The fiducials appear here when the telescope crosses them. Those
              crossed before boson connected are not known.
            </Typography>
          )}
        </Paper>
      </Box>
    </>
  );
}

/** The fiducials crossed by the axes of the telescope at APO, and their errors. */
export default function Fiducials() {
  return (
    <ObservatoryWindow title='Fiducials' observatory='APO'>
      <FiducialsView />
    </ObservatoryWindow>
  );
}
