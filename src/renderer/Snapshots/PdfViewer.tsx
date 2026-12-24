/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: PdfViewer.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, CircularProgress, Typography } from '@mui/material';
import React from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { fetchFile } from 'renderer/api';
import { matchesPositioner } from './model';

// Bundled with boson, so that it works offline.
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

// The content security policy does not allow WebAssembly.
const OPTIONS = { useWasm: false };

type PageProxy = Parameters<
  NonNullable<React.ComponentProps<typeof Page>['onLoadSuccess']>
>[0];

interface Label {
  text: string;
  /** Top left corner, in PDF units. */
  x: number;
  y: number;
}

type File = { data: Uint8Array } | { error: string };

function Message({ children }: { children: React.ReactNode }) {
  return (
    <Typography color='text.secondary' sx={{ p: 3, textAlign: 'center' }}>
      {children}
    </Typography>
  );
}

interface PdfPageProps {
  width: number;
  zoom: number;
  searchText: string;
}

/** The first page, with a circle around the positioner that is being searched. */
function PdfPage({ width, zoom, searchText }: PdfPageProps) {
  const [page, setPage] = React.useState<PageProxy | null>(null);
  const [labels, setLabels] = React.useState<Label[]>([]);

  const handleLoad = (loaded: PageProxy) => {
    setPage(loaded);
    loaded
      .getTextContent()
      .then(({ items }) => {
        setLabels(
          items.flatMap((item) =>
            'str' in item
              ? [
                  {
                    text: item.str,
                    x: item.transform[4],
                    y: item.transform[5] + item.height,
                  },
                ]
              : []
          )
        );
      })
      .catch(console.error);
  };

  const viewport = page?.getViewport({
    scale: (zoom * width) / page.getViewport({ scale: 1 }).width,
  });
  const size = 30 * zoom;

  return (
    <Box sx={{ position: 'relative', width: 'fit-content' }}>
      <Page
        pageNumber={1}
        width={width}
        scale={zoom}
        onLoadSuccess={handleLoad}
        renderTextLayer={false}
        // Following a link would replace the window with the page.
        renderAnnotationLayer={false}
        loading=''
      />
      {viewport &&
        labels
          .filter((label) => matchesPositioner(label.text, searchText))
          .map((label, index) => {
            const [left, top] = viewport.convertToViewportPoint(
              label.x,
              label.y
            );
            return (
              <Box
                key={index}
                data-testid='marker'
                sx={{
                  position: 'absolute',
                  left: left - size / 2,
                  top: top - size / 2,
                  width: size,
                  height: size,
                  borderRadius: '50%',
                  border: '3px solid',
                  borderColor: 'error.main',
                  pointerEvents: 'none',
                }}
              />
            );
          })}
    </Box>
  );
}

interface PdfViewerProps {
  path: string;
  /** How many times wider than the window. */
  zoom: number;
  searchText: string;
}

/** Downloads and shows a PDF. Use the path as key. */
export default function PdfViewer({ path, zoom, searchText }: PdfViewerProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [width, setWidth] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    fetchFile(path)
      .then((buffer) => {
        if (active) setFile({ data: new Uint8Array(buffer) });
      })
      .catch((error: unknown) => {
        if (active) setFile({ error: String(error) });
      });
    return () => {
      active = false;
    };
  }, [path]);

  const ref = React.useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Box
      ref={ref}
      sx={{ height: '100%', overflow: 'auto', scrollbarGutter: 'stable' }}
    >
      {file && 'error' in file ? (
        <Message>{file.error}</Message>
      ) : file && width > 0 ? (
        <Document
          file={file}
          options={OPTIONS}
          loading=''
          error={<Message>The PDF cannot be shown.</Message>}
        >
          {/* The drawings assume a white background. */}
          <Box sx={{ width: 'fit-content', bgcolor: 'common.white' }}>
            <PdfPage width={width} zoom={zoom} searchText={searchText} />
          </Box>
        </Document>
      ) : (
        <Box sx={{ p: 3, textAlign: 'center' }}>
          <CircularProgress size={24} />
        </Box>
      )}
    </Box>
  );
}
