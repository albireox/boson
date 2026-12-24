/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Images.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Stack } from '@mui/material';
import React from 'react';
import type { Keyword } from 'renderer/api';
import { useStore, useWindowSize } from 'renderer/hooks';
import {
  getImagePath,
  FitsFrame,
  type FitsFrameHandle,
} from 'renderer/FitsFrame';
import { getImageLabel } from './values';

export const CAMERAS = ['gfa2', 'gfa5'] as const;

export type Camera = (typeof CAMERAS)[number];

interface ImagesProps {
  bundle: Keyword | undefined;
  selected: Camera | null;
  onSelect: (camera: Camera | null) => void;
  frames: React.RefObject<Partial<Record<Camera, FitsFrameHandle | null>>>;
}

/** The last images of the cameras. Click to select one, double click to expand it. */
export default function Images(props: ImagesProps) {
  const { bundle, selected, onSelect, frames } = props;
  const [expanded, setExpanded] = React.useState<Camera | null>(null);
  const { width } = useWindowSize();
  const [colormap] = useStore<string>('guider.colormap');
  const [scale] = useStore<string>('guider.scale');
  const [scalelim] = useStore<string>('guider.scalelim');
  const size = Math.round(width * 0.4);

  return (
    <Stack direction='row' sx={{ justifyContent: 'center' }}>
      {CAMERAS.map((camera) => {
        const path = getImagePath(bundle, camera);
        return (
          <FitsFrame
            key={camera}
            ref={(frame) => {
              frames.current[camera] = frame;
            }}
            display={camera}
            path={path}
            size={expanded === camera ? size * 2 : size}
            options={{ colormap, scale, scalelim }}
            label={getImageLabel(path)}
            selected={selected === camera && expanded !== camera}
            hidden={expanded !== null && expanded !== camera}
            onClick={() => onSelect(selected === camera ? null : camera)}
            expanded={expanded === camera}
            onExpand={() => {
              const next = expanded === null ? camera : null;
              setExpanded(next);
              onSelect(next);
            }}
          />
        );
      })}
    </Stack>
  );
}
