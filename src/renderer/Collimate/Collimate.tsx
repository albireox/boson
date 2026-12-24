/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Collimate.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Chip, Stack } from '@mui/material';
import React from 'react';
import { WindowContent } from 'renderer/components';
import { useObservatory, useTccKeywords } from 'renderer/hooks';
import type { FitsFrameHandle } from 'renderer/FitsFrame';
import { getAxes, getRotatorPosition } from './values';
import Controls from './Controls';
import Header from './Header';
import Images, { type Camera, CAMERAS } from './Images';
import MirrorPlot from './MirrorPlot';
import MirrorTable from './MirrorTable';
import useSequence from './useSequence';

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

  const [selected, setSelected] = React.useState<Camera | null>(null);
  const frames = React.useRef<Partial<Record<Camera, FitsFrameHandle | null>>>(
    {}
  );

  const expose = useSequence();
  const offset = useSequence();

  const forSelected = (action: (frame: FitsFrameHandle) => void) => {
    CAMERAS.filter((camera) => !selected || camera === selected).forEach(
      (camera) => {
        const frame = frames.current[camera];
        if (frame) action(frame);
      }
    );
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
      />
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack spacing={2}>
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
      </WindowContent>
    </Box>
  );
}
