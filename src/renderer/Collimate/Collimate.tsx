/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Collimate.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Chip, Stack } from '@mui/material';
import React from 'react';
import { openInDs9 } from 'renderer/api';
import {
  useFeedback,
  useObservatory,
  useStore,
  useTccKeywords,
} from 'renderer/hooks';
import { getImagePath, type Js9FrameHandle } from 'renderer/Js9';
import { getAxes, getRotatorPosition } from './values';
import Controls from './Controls';
import Header from './Header';
import Images, { type Camera, CAMERAS } from './Images';
import MirrorPlot from './MirrorPlot';
import MirrorTable from './MirrorTable';
import useSequence from './useSequence';

/**
 * Reloads the window every few minutes, since JS9 does not free all the memory. It waits
 * while `busy`, so that a sequence of commands is not interrupted.
 */
function useReload(busy: boolean) {
  const [minutes] = useStore<number>('guider.refreshInterval');
  const [due, setDue] = React.useState(false);

  React.useEffect(() => {
    if (!minutes) return undefined;
    const timer = window.setInterval(() => setDue(true), minutes * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [minutes]);

  React.useEffect(() => {
    if (due && !busy) window.location.reload();
  }, [due, busy]);
}

const STATE_COLORS: Record<string, 'warning' | 'error' | undefined> = {
  Slewing: 'warning',
  Drifting: 'warning',
  Halting: 'error',
  Halted: 'error',
};

export default function Collimate() {
  const observatory = useObservatory();
  const keywords = useTccKeywords([
    'fliswarm.filename_bundle',
    'tcc.AxisCmdState',
    'tcc.AxePos',
    'tcc.PrimState',
    'tcc.SecState',
    'tcc.PrimOrient',
    'tcc.SecOrient',
  ]);
  const bundle = keywords['fliswarm.filename_bundle'];
  const axePos = keywords['tcc.AxePos'];
  const axisCmdState = keywords['tcc.AxisCmdState'];

  const { showError } = useFeedback();
  const [selected, setSelected] = React.useState<Camera | null>(null);
  const frames = React.useRef<Partial<Record<Camera, Js9FrameHandle | null>>>(
    {}
  );

  const expose = useSequence();
  const offset = useSequence();
  useReload(
    expose.running ||
      offset.running ||
      expose.failure !== null ||
      offset.failure !== null
  );

  const forSelected = (action: (frame: Js9FrameHandle) => void) => {
    CAMERAS.filter((camera) => !selected || camera === selected).forEach(
      (camera) => {
        const frame = frames.current[camera];
        if (frame) action(frame);
      }
    );
  };

  const handleOpenInDs9 = () => {
    if (!selected) {
      showError('Select a frame to open in DS9.');
      return;
    }
    const path = getImagePath(bundle, selected);
    if (path) openInDs9(path).catch(showError);
  };

  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <Header
        bundle={bundle}
        onZoom={(direction) => forSelected((frame) => frame.zoom(direction))}
        onReset={() => forSelected((frame) => frame.reset())}
        onOpenInDs9={handleOpenInDs9}
      />
      <Stack
        spacing={2}
        sx={{ flexGrow: 1, minHeight: 0, overflow: 'auto', px: 2, py: 1.5 }}
      >
        <Box sx={{ flexShrink: 0 }}>
          <Images
            bundle={bundle}
            selected={selected}
            onSelect={setSelected}
            frames={frames}
          />
        </Box>
        <Stack
          direction='row'
          useFlexGap
          sx={{ flexWrap: 'wrap', flexShrink: 0, gap: 1 }}
        >
          {getAxes(axePos, axisCmdState).map((axis) => (
            <Chip
              key={axis.name}
              color={STATE_COLORS[axis.state] ?? 'default'}
              label={`${axis.name}: ${axis.position} [${axis.state}]`}
            />
          ))}
        </Stack>
        <Box sx={{ flexShrink: 0 }}>
          <MirrorTable
            primOrient={keywords['tcc.PrimOrient']}
            secOrient={keywords['tcc.SecOrient']}
            primState={keywords['tcc.PrimState']}
            secState={keywords['tcc.SecState']}
          />
        </Box>
        <Stack
          direction='row'
          useFlexGap
          sx={{ flexWrap: 'wrap', flexShrink: 0, gap: 3 }}
        >
          <Box sx={{ flex: '1 1 340px', minWidth: 0 }}>
            <Controls
              axePos={axePos}
              axisCmdState={axisCmdState}
              expose={expose}
              offset={offset}
            />
          </Box>
          {/* The angles of the cameras are only valid for the telescope at APO. */}
          <MirrorPlot
            rotPos={
              observatory === 'LCO' ? undefined : getRotatorPosition(axePos)
            }
          />
        </Stack>
      </Stack>
    </Box>
  );
}
