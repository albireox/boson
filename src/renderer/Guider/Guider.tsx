/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Guider.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack } from '@mui/material';
import React from 'react';
import { useKeyword, useStore } from 'renderer/hooks';
import {
  getImagePath,
  type ImageOptions,
  type Js9FrameHandle,
} from 'renderer/Js9';
import ExposeRow from './ExposeRow';
import GuiderHeader from './GuiderHeader';
import GuideTable from './GuideTable';
import ImageGrid from './ImageGrid';

export default function Guider() {
  const [options] = useStore<ImageOptions>('guider');
  const [refreshInterval] = useStore<number>('guider.refreshInterval');
  const bundle = useKeyword('fliswarm.filename_bundle');

  const [selected, setSelected] = React.useState<string | null>(null);
  const frames = React.useRef(new Map<string, Js9FrameHandle>());

  React.useEffect(() => {
    if (!refreshInterval) return undefined;
    // JS9 does not release all the memory. Do not interrupt if the user is typing.
    const interval = setInterval(
      () => {
        if (!(document.activeElement instanceof HTMLInputElement)) {
          window.location.reload();
        }
      },
      refreshInterval * 60 * 1000
    );
    return () => clearInterval(interval);
  }, [refreshInterval]);

  /** The zoom buttons affect the selected image, or all of them. */
  const forFrames = (action: (frame: Js9FrameHandle) => void) => {
    for (const [camera, frame] of frames.current) {
      if (!selected || camera === selected) action(frame);
    }
  };

  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <GuiderHeader
        onZoom={(direction) => forFrames((frame) => frame.zoom(direction))}
        onReset={() => forFrames((frame) => frame.reset())}
        selectedPath={selected && getImagePath(bundle, selected)}
      />
      <Stack
        spacing={2}
        sx={{ flexGrow: 1, minHeight: 0, overflowY: 'auto', px: 3, py: 2 }}
      >
        <ImageGrid
          bundle={bundle}
          options={options}
          selected={selected}
          onSelect={setSelected}
          frames={frames}
        />
        <ExposeRow />
        <GuideTable />
      </Stack>
    </Box>
  );
}
