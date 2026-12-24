/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Js9Frame.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography } from '@mui/material';
import React from 'react';
import { fetchFile } from 'renderer/api';
import { getSnapshotPath } from './files';
import loadJs9, { type Js9Api } from './loadJs9';

/** How to show an image, with the names used by JS9. */
export interface ImageOptions {
  colormap: string;
  scale: string;
  /** How to choose the limits of the scale. */
  scalelim: string;
}

export interface Js9FrameHandle {
  zoom: (direction: 'in' | 'out' | 'toFit') => void;
  /** Restores the zoom, the position, and the contrast. */
  reset: () => void;
}

export interface Js9FrameProps {
  /** Identifies the frame. Must be unique in the window, and valid as an HTML ID. */
  display: string;
  /** Path of the image in the web server of the observatory, if there is one. */
  path: string | null;
  /** The width and height, in pixels. */
  size: number;
  options: ImageOptions;
  /** Text to show over the image. */
  label?: string;
  selected?: boolean;
  hidden?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  ref?: React.Ref<Js9FrameHandle>;
}

/** JS9 throws its errors, and they must not affect the rest of the window. */
function attempt(action: () => void) {
  try {
    action();
  } catch (error) {
    console.error(error);
  }
}

/** Shows a FITS image. */
export default function Js9Frame(props: Js9FrameProps) {
  const { display, path, size, options, label, selected, hidden, ref } = props;
  const { colormap, scale, scalelim } = options;

  const [js9, setJs9] = React.useState<Js9Api | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  /** The image that is being shown. */
  const [loadedPath, setLoadedPath] = React.useState<string | null>(null);
  /** Keep the zoom of the user when a new image arrives. */
  const isZoomed = React.useRef(false);

  React.useEffect(() => {
    let active = true;
    loadJs9()
      .then((loaded) => {
        if (!active) return;
        loaded.AddDivs(display);
        setJs9(loaded);
      })
      .catch((reason: unknown) => setError(String(reason)));
    return () => {
      active = false;
    };
  }, [display]);

  React.useEffect(() => {
    if (!js9 || !path) return undefined;

    let active = true;
    fetchFile(getSnapshotPath(path))
      .then((data) => {
        // There may be a newer image.
        if (!active) return;
        js9.CloseImage({ display, clear: true });
        js9.Load(
          new File([data], path.split('/').at(-1) ?? display),
          {
            onload: () => {
              if (!active) return;
              setError(null);
              setLoadedPath(path);
            },
          },
          { display }
        );
      })
      .catch((reason: unknown) => {
        if (!active) return;
        js9.CloseImage({ display, clear: true });
        setLoadedPath(null);
        setError(String(reason));
      });
    return () => {
      active = false;
    };
  }, [js9, path, display]);

  React.useEffect(() => {
    if (!js9 || !loadedPath) return;
    attempt(() => {
      js9.SetColormap(colormap, { display });
      js9.SetScale(scale, { display });
      js9.SetScale(scalelim, { display });
      if (!isZoomed.current) js9.SetZoom('toFit', { display });
    });
  }, [js9, loadedPath, display, colormap, scale, scalelim]);

  React.useEffect(() => {
    if (!js9) return;
    attempt(() => {
      js9.ResizeDisplay(size, size, { display });
      if (loadedPath && !isZoomed.current) js9.SetZoom('toFit', { display });
    });
  }, [js9, size, display, loadedPath]);

  React.useImperativeHandle(
    ref,
    () => ({
      zoom: (direction) => {
        if (!js9 || !loadedPath) return;
        attempt(() => js9.SetZoom(direction, { display }));
        isZoomed.current = direction !== 'toFit';
      },
      reset: () => {
        if (!js9 || !loadedPath) return;
        isZoomed.current = false;
        attempt(() => {
          js9.SetColormap('reset', { display });
          js9.SetZoom('toFit', { display });
          const image = js9.GetImageData({ display });
          if (image) js9.SetPan(image.width / 2, image.height / 2, { display });
        });
      },
    }),
    [js9, loadedPath, display]
  );

  return (
    <Box
      onClick={props.onClick}
      onDoubleClick={props.onDoubleClick}
      sx={{
        display: hidden ? 'none' : 'block',
        position: 'relative',
        flexShrink: 0,
        width: size,
        height: size,
        overflow: 'hidden',
        bgcolor: 'background.paper',
        // JS9 creates these elements.
        '& .JS9Container, & .JS9Image': { bgcolor: 'transparent' },
        '& .JS9Message': { visibility: 'hidden' },
        '&:hover .JS9Message': { visibility: 'visible' },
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
      {/* React must not change the contents of this element. */}
      <Box
        className='JS9'
        id={display}
        data-width={`${size}px`}
        data-height={`${size}px`}
        sx={{ visibility: loadedPath ? 'visible' : 'hidden' }}
      />
      {(label || !loadedPath) && (
        <Typography
          variant='caption'
          sx={{
            position: 'absolute',
            top: 6,
            left: 6,
            maxWidth: 'calc(100% - 12px)',
            px: 0.75,
            borderRadius: 0.5,
            bgcolor: 'background.paper',
            color: error ? 'error.main' : 'text.secondary',
            pointerEvents: 'none',
            overflowWrap: 'anywhere',
          }}
        >
          {error ?? label ?? display}
        </Typography>
      )}
    </Box>
  );
}
