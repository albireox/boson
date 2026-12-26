/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ImageGrid.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import React from 'react';
import type { Keyword } from 'renderer/api';
import { useWindowSize } from 'renderer/hooks';
import {
  getImagePath,
  isMissing,
  type ImageOptions,
  FitsFrame,
  type FitsFrameHandle,
} from 'renderer/FitsFrame';

const CAMERAS = ['gfa1', 'gfa2', 'gfa3', 'gfa4', 'gfa5', 'gfa6'];
const GAP = 4;

interface ImageGridProps {
  /** `fliswarm.filename_bundle`. */
  bundle: Keyword | undefined;
  options: ImageOptions;
  /** The camera that the user has selected, if any. */
  selected: string | null;
  onSelect: (camera: string | null) => void;
  frames: React.RefObject<Map<string, FitsFrameHandle>>;
}

/**
 * The images of the guide cameras. Click on one to select it, and double click to only
 * show that one.
 */
export default function ImageGrid(props: ImageGridProps) {
  const { bundle, options, selected, onSelect, frames } = props;
  const { width } = useWindowSize();
  const [expanded, setExpanded] = React.useState<string | null>(null);

  const size = Math.round(width / 3.2);
  const gridHeight = size * 2 + GAP;

  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: `${GAP}px`,
        flexShrink: 0,
        height: gridHeight,
      }}
    >
      {CAMERAS.map((camera) => (
        <FitsFrame
          key={camera}
          display={camera}
          path={getImagePath(bundle, camera)}
          outdated={isMissing(bundle, camera)}
          options={options}
          size={camera === expanded ? gridHeight : size}
          hidden={expanded !== null && camera !== expanded}
          selected={camera === selected && !expanded}
          onClick={() => {
            if (!expanded) onSelect(camera === selected ? null : camera);
          }}
          expanded={camera === expanded}
          onExpand={() => {
            const next = expanded ? null : camera;
            setExpanded(next);
            onSelect(next);
          }}
          ref={(frame) => {
            if (frame) frames.current.set(camera, frame);
            return () => {
              frames.current.delete(camera);
            };
          }}
        />
      ))}
    </Box>
  );
}
