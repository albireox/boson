/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Guider.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack } from '@mui/material';
import React from 'react';
import { WindowContent } from 'renderer/components';
import { useKeyword, useServerChanges, useStore } from 'renderer/hooks';
import { type ImageOptions, type FitsFrameHandle } from 'renderer/FitsFrame';
import CameraTable from './CameraTable';
import GuideBar from './GuideBar';
import GuiderHeader from './GuiderHeader';
import GuideTable from './GuideTable';
import ImageGrid from './ImageGrid';

function GuiderView() {
  const [options] = useStore<ImageOptions>('guider');
  const bundle = useKeyword('fliswarm.filename_bundle');

  const [selected, setSelected] = React.useState<string | null>(null);
  const frames = React.useRef(new Map<string, FitsFrameHandle>());

  /** The zoom buttons affect the selected image, or all of them. */
  const forFrames = (action: (frame: FitsFrameHandle) => void) => {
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
      />
      <GuideBar />
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack spacing={1.5}>
          <ImageGrid
            bundle={bundle}
            options={options}
            selected={selected}
            onSelect={setSelected}
            frames={frames}
          />
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'minmax(max-content, 1.1fr) 1fr',
              alignItems: 'start',
              gap: 1.5,
            }}
          >
            <GuideTable />
            <CameraTable />
          </Box>
        </Stack>
      </WindowContent>
    </Box>
  );
}

export default function Guider() {
  // The images of other server are not valid.
  return <GuiderView key={useServerChanges()} />;
}
