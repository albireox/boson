/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FitsFrame.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import {
  COLORMAPS,
  FitsViewer,
  LIMITS,
  type Pixel,
  readFits,
  readImage,
  SCALES,
  type Settings,
} from 'fits-viewer';
import { ExternalLink, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import React from 'react';
import { fetchFile, openInDs9 } from 'renderer/api';
import { HeaderIconButton } from 'renderer/components';
import { useFeedback } from 'renderer/hooks';
import loadImage from './loadImage';
import { getCameraLabel, getImageLabel, getSnapshotPath } from './files';

/** How to show an image, as it is in the configuration. */
export interface ImageOptions {
  colormap: string;
  scale: string;
  /** How to choose the limits of the scale. */
  scalelim: string;
}

export interface FitsFrameHandle {
  zoom: (direction: 'in' | 'out') => void;
  /** Restores the zoom, the position, and the contrast. */
  reset: () => void;
}

export interface FitsFrameProps {
  /** The name of the camera, which must be unique in the window. */
  display: string;
  /**
   * Path of the image in the web server of the observatory. Without one it keeps the
   * previous image.
   */
  path: string | null;
  /**
   * Downloads the image itself, for the cameras that do not have a smaller version. It can
   * take several seconds.
   */
  isFullSize?: boolean;
  /**
   * Path of the processed version of the image, if there is or will be one. Until it exists
   * it shows the one in `path`.
   */
  processedPath?: string;
  /** The width and height, in pixels or as a percentage of its container. */
  size: number | string;
  options: ImageOptions;
  /** The camera is not in the last exposure, so the image is from a previous one. */
  outdated?: boolean;
  selected?: boolean;
  /** Whether it is the only image shown. */
  expanded?: boolean;
  hidden?: boolean;
  onClick?: () => void;
  /** Expands the image, or restores its size. Without it there is no button. */
  onExpand?: () => void;
  ref?: React.Ref<FitsFrameHandle>;
}

const ZOOM_FACTOR = 2;

/** The style of what is over the image. */
const OVERLAY = {
  position: 'absolute',
  borderRadius: 0.5,
  bgcolor: 'background.paper',
} as const;

/** The value, or the first option if it is not one of them. */
function choose<T extends string>(options: readonly T[], value: string) {
  return options.find((option) => option === value) ?? options[0];
}

function getSettings(options: ImageOptions): Settings {
  return {
    colormap: choose(COLORMAPS, options.colormap),
    scale: choose(SCALES, options.scale),
    limits: choose(LIMITS, options.scalelim),
  };
}

function formatPixel({ x, y, value }: Pixel) {
  const text = Number.isInteger(value) ? value : value.toPrecision(6);
  return `${x.toFixed(1)}, ${y.toFixed(1)}: ${text}`;
}

/** Shows a FITS image. */
export default function FitsFrame(props: FitsFrameProps) {
  const { display, path, size, options, outdated, ref } = props;
  const { selected, expanded, hidden, onClick, onExpand } = props;
  const { isFullSize = false, processedPath } = props;
  const { colormap, scale, scalelim } = options;

  const name = getCameraLabel(display);
  const { showError } = useFeedback();
  const container = React.useRef<HTMLDivElement>(null);
  const viewer = React.useRef<FitsViewer | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  /** The path of the image that is visible. */
  const [shown, setShown] = React.useState<string | null>(null);
  const shownPath = React.useRef<string | null>(null);
  const [pixel, setPixel] = React.useState<Pixel | null>(null);

  React.useEffect(() => {
    if (!container.current) return undefined;
    const current = new FitsViewer(container.current, { onPixel: setPixel });
    viewer.current = current;
    return () => {
      viewer.current = null;
      current.destroy();
    };
  }, []);

  React.useEffect(() => {
    viewer.current?.setSettings(getSettings({ colormap, scale, scalelim }));
  }, [colormap, scale, scalelim]);

  React.useEffect(() => {
    if (!path) return undefined;

    let active = true;
    const show = async (newPath: string) => {
      const data = await fetchFile(
        isFullSize ? newPath : getSnapshotPath(newPath)
      );
      // There may be a newer image.
      if (!active) return;
      viewer.current?.setImage(readImage(readFits(data)));
      shownPath.current = newPath;
      setShown(newPath);
      setError(null);
    };
    loadImage({
      path,
      processedPath,
      isShown: shownPath.current === path,
      show,
      isActive: () => active,
    }).catch((reason: unknown) => {
      if (!active) return;
      viewer.current?.setImage(null);
      shownPath.current = null;
      setShown(null);
      setError(reason instanceof Error ? reason.message : String(reason));
    });
    return () => {
      active = false;
    };
  }, [path, processedPath, isFullSize]);

  const isProcessed = shown !== null && shown === processedPath;
  const lastPath = isProcessed ? shown : (path ?? shown);
  const isLoading = isFullSize && lastPath !== shown && !error;

  React.useImperativeHandle(
    ref,
    () => ({
      zoom: (direction) => {
        viewer.current?.zoomBy(
          direction === 'in' ? ZOOM_FACTOR : 1 / ZOOM_FACTOR
        );
      },
      reset: () => viewer.current?.reset(),
    }),
    []
  );

  return (
    <Box
      onClick={onClick}
      onDoubleClick={onExpand}
      sx={{
        display: hidden ? 'none' : 'block',
        position: 'relative',
        flexShrink: 0,
        width: size,
        height: size,
        overflow: 'hidden',
        bgcolor: 'background.paper',
        '&:hover .FitsFrame-buttons, & .FitsFrame-buttons:has(:focus-visible)':
          {
            opacity: 1,
          },
        // Over the image, which would hide a normal border.
        '&::after': {
          content: '""',
          position: 'absolute',
          inset: 0,
          border: selected ? 3 : 1,
          borderColor: selected ? 'info.main' : 'divider',
          pointerEvents: 'none',
          zIndex: 1,
        },
      }}
    >
      <Box
        ref={container}
        id={display}
        sx={{ width: '100%', height: '100%', cursor: 'crosshair' }}
      />
      <Typography
        variant='caption'
        sx={{
          ...OVERLAY,
          top: 6,
          left: 6,
          maxWidth: 'calc(100% - 12px)',
          px: 0.75,
          color: outdated && shown ? 'text.disabled' : 'text.secondary',
          pointerEvents: 'none',
          overflowWrap: 'anywhere',
        }}
      >
        {getImageLabel(shown) ?? name}
        {outdated && (shown ? ' (previous exposure)' : ' (no image)')}
        {isLoading &&
          (shown ? ' (loading the next image)' : ' (loading the image)')}
        {error && (
          <Box component='span' sx={{ color: 'error.main' }}>
            {' '}
            {error}
          </Box>
        )}
      </Typography>
      <Stack
        direction='row'
        className='FitsFrame-buttons'
        // They are not clicks in the image.
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        sx={{ ...OVERLAY, top: 6, right: 6, opacity: 0 }}
      >
        {shown && (
          <HeaderIconButton
            Icon={RotateCcw}
            label={`Reset ${name}`}
            onClick={() => viewer.current?.reset()}
          />
        )}
        {lastPath && (
          <HeaderIconButton
            Icon={ExternalLink}
            label={`Open ${name} in DS9`}
            onClick={() => {
              openInDs9(lastPath).catch(showError);
            }}
          />
        )}
        {onExpand && (
          <HeaderIconButton
            // It moves after a click, and the tooltip of the same element would stay open.
            key={String(expanded)}
            Icon={expanded ? Minimize2 : Maximize2}
            label={expanded ? 'Show all the images' : `Expand ${name}`}
            onClick={onExpand}
          />
        )}
      </Stack>
      {pixel && (
        <Typography
          variant='caption'
          noWrap
          sx={{
            ...OVERLAY,
            bottom: 6,
            left: 6,
            maxWidth: 'calc(100% - 12px)',
            px: 0.75,
            fontFamily: 'fontFamilyMono',
            pointerEvents: 'none',
          }}
        >
          {formatPixel(pixel)}
        </Typography>
      )}
    </Box>
  );
}
