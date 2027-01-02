/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: PdfViewer.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, CircularProgress, Typography } from '@mui/material';
import type { PDFPageProxy } from 'pdfjs-dist';
import React from 'react';
import { ResetZoomButton } from 'renderer/components';
import { usePanZoom } from 'renderer/hooks';
import { constrain, FULL_VIEW, showPoint, type View } from 'renderer/panZoom';
import { getLimits, getPlacement, type Size, toViewPoint } from './geometry';
import { matchesPositioner } from './model';
import PageRenderer from './PageRenderer';
import usePdf, { type Label } from './usePdf';

/** The circle around a positioner, in the units of the PDF, and its minimum in pixels. */
const MARKER_SIZE = 26;
const MIN_MARKER_SIZE = 24;

interface ViewProps {
  view: View;
  setView: React.Dispatch<React.SetStateAction<View>>;
}

interface PdfPageProps extends ViewProps {
  page: PDFPageProxy;
  labels: Label[];
  size: Size;
  searchText: string;
}

/** The page, with a circle around the positioner that is being searched. */
function PdfPage(props: PdfPageProps) {
  const { page, labels, size, searchText, setView } = props;
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const renderer = React.useRef<PageRenderer | null>(null);
  const [hasFailed, setHasFailed] = React.useState(false);

  const pageSize = page.getViewport({ scale: 1 });
  const limits = getLimits(pageSize, size);
  // The size of the window or the slider can leave it out of the limits.
  const view = constrain(props.view, limits);
  const { ref, isZoomed, cursor, handlers } = usePanZoom({
    view,
    setView,
    limits,
  });

  React.useEffect(() => {
    if (!canvas.current) return undefined;
    renderer.current = new PageRenderer(canvas.current, page, (error) => {
      console.error(error);
      setHasFailed(true);
    });
    return () => renderer.current?.destroy();
  }, [page]);

  // Before the browser paints, so that the circles move with the page.
  React.useLayoutEffect(() => {
    renderer.current?.update(size, view);
  });

  const found = labels.filter(({ text }) =>
    matchesPositioner(text, searchText)
  );
  const first = found.at(0);
  const showFound = React.useEffectEvent((label: Label) => {
    const point = toViewPoint(pageSize, size, label.center);
    setView((current) => showPoint(current, point, limits));
  });
  React.useEffect(() => {
    if (first) showFound(first);
  }, [first]);

  const placement = getPlacement(pageSize, size, view);
  const markerSize = Math.max(MARKER_SIZE * placement.scale, MIN_MARKER_SIZE);

  if (hasFailed) return <Message>The PDF cannot be shown.</Message>;

  return (
    <>
      <Box
        ref={ref}
        {...handlers}
        sx={{ position: 'absolute', inset: 0, overflow: 'hidden' }}
        style={{ cursor }}
      >
        <canvas
          ref={canvas}
          style={{ display: 'block', transformOrigin: '0 0' }}
        />
        {found.map(({ text, center }) => (
          <Box
            key={text}
            data-testid='marker'
            sx={{
              position: 'absolute',
              borderRadius: '50%',
              border: '3px solid',
              borderColor: 'error.main',
              pointerEvents: 'none',
            }}
            style={{
              left: placement.x + center.x * placement.scale - markerSize / 2,
              top: placement.y + center.y * placement.scale - markerSize / 2,
              width: markerSize,
              height: markerSize,
            }}
          />
        ))}
      </Box>
      {isZoomed && <ResetZoomButton onClick={() => setView(FULL_VIEW)} />}
    </>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <Typography color='textSecondary' sx={{ p: 3, textAlign: 'center' }}>
      {children}
    </Typography>
  );
}

interface PdfViewerProps extends ViewProps {
  path: string;
  /** The positioner to find, if any. */
  searchText?: string;
}

/**
 * Downloads and shows a PDF. Use the wheel to zoom, and drag to move it. Use the path as
 * key.
 */
export default function PdfViewer(props: PdfViewerProps) {
  const { path, searchText = '', ...rest } = props;
  const pdf = usePdf(path);
  const [size, setSize] = React.useState<Size>({ width: 0, height: 0 });

  const ref = React.useCallback((element: HTMLDivElement | null) => {
    if (!element) return undefined;
    const observer = new ResizeObserver(() =>
      setSize({ width: element.clientWidth, height: element.clientHeight })
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const getContents = () => {
    if (pdf === null) {
      return (
        <Box sx={{ p: 3, textAlign: 'center' }}>
          <CircularProgress size={24} />
        </Box>
      );
    }
    if ('error' in pdf) return <Message>{pdf.error}</Message>;
    if (size.width === 0 || size.height === 0) return null;
    return <PdfPage {...pdf} size={size} searchText={searchText} {...rest} />;
  };

  return (
    <Box
      ref={ref}
      sx={{
        position: 'relative',
        height: '100%',
        // The drawings assume a white background.
        bgcolor: pdf && 'page' in pdf ? 'common.white' : undefined,
      }}
    >
      {getContents()}
    </Box>
  );
}
