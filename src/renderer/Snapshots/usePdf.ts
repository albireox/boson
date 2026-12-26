/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: usePdf.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  getDocument,
  GlobalWorkerOptions,
  type PDFPageProxy,
} from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import React from 'react';
import { fetchFile } from 'renderer/api';
import type { Point } from 'renderer/panZoom';
import { getTextCenter } from './geometry';

// Bundled with boson, so that it works offline.
GlobalWorkerOptions.workerSrc = workerUrl;

export interface Label {
  text: string;
  /** Its centre, from the top left corner of the page. */
  center: Point;
}

export type Pdf =
  | { page: PDFPageProxy; labels: Label[] }
  | { error: string }
  | null;

async function getLabels(page: PDFPageProxy): Promise<Label[]> {
  const viewport = page.getViewport({ scale: 1 });
  const { items } = await page.getTextContent();
  return items.flatMap((item) => {
    if (!('str' in item) || item.str.trim() === '') return [];
    const center = getTextCenter(item);
    const [x, y] = viewport.convertToViewportPoint(center.x, center.y);
    return [{ text: item.str, center: { x, y } }];
  });
}

/** Downloads a PDF. Returns its first page, or `null` until it is available. */
export default function usePdf(path: string): Pdf {
  const [pdf, setPdf] = React.useState<Pdf>(null);

  React.useEffect(() => {
    let active = true;
    let close: (() => void) | undefined;

    const load = async () => {
      let data: ArrayBuffer;
      try {
        data = await fetchFile(path);
      } catch (error) {
        if (active) setPdf({ error: String(error) });
        return;
      }
      if (!active) return;

      // The content security policy does not allow WebAssembly.
      const task = getDocument({ data, useWasm: false });
      close = () => void task.destroy();
      try {
        const page = await (await task.promise).getPage(1);
        const labels = await getLabels(page);
        if (active) setPdf({ page, labels });
      } catch (error) {
        if (!active) return;
        console.error(error);
        setPdf({ error: 'The PDF cannot be shown.' });
      }
    };
    void load();

    return () => {
      active = false;
      close?.();
    };
  }, [path]);

  return pdf;
}
