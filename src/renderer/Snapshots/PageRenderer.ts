/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: PageRenderer.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { PDFPageProxy, RenderTask } from 'pdfjs-dist';
import type { View } from 'renderer/panZoom';
import { getPlacement, type Size } from './geometry';

interface Target {
  size: Size;
  view: View;
  /** Physical pixels for each pixel. */
  ratio: number;
}

/**
 * Draws the visible part of a page in a canvas, always with the resolution of the screen.
 * With a large zoom the whole page would need hundreds of MB. While it draws, which takes
 * some milliseconds, it moves the previous drawing to its new position.
 */
export default class PageRenderer {
  /** What the canvas has. */
  private drawn: Target | null = null;

  private wanted: Target | null = null;

  private task: RenderTask | null = null;

  private isDestroyed = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly page: PDFPageProxy,
    private readonly onError: (error: unknown) => void
  ) {}

  update(size: Size, view: View) {
    this.wanted = { size, view, ratio: window.devicePixelRatio };
    this.place();
    if (!this.task) this.draw(this.wanted);
  }

  destroy() {
    this.isDestroyed = true;
    this.task?.cancel();
  }

  private getPlacement({ size, view }: Target) {
    return getPlacement(this.page.getViewport({ scale: 1 }), size, view);
  }

  /** Moves what is already drawn. */
  private place() {
    if (!this.drawn || !this.wanted) return;
    const from = this.getPlacement(this.drawn);
    const to = this.getPlacement(this.wanted);
    const scale = to.scale / from.scale;
    const x = to.x - from.x * scale;
    const y = to.y - from.y * scale;
    this.canvas.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  }

  private draw(target: Target) {
    const { size, ratio } = target;
    const { scale, x, y } = this.getPlacement(target);
    // In other canvas, since drawing takes several frames.
    const buffer = document.createElement('canvas');
    buffer.width = Math.round(size.width * ratio);
    buffer.height = Math.round(size.height * ratio);

    this.task = this.page.render({
      canvas: buffer,
      viewport: this.page.getViewport({
        scale: scale * ratio,
        offsetX: x * ratio,
        offsetY: y * ratio,
      }),
    });
    this.task.promise
      .then(() => {
        if (this.isDestroyed) return;
        this.task = null;
        this.show(buffer, target);
        // It has changed while drawing.
        if (this.wanted && this.wanted !== target) this.draw(this.wanted);
      })
      .catch((error: unknown) => {
        if (this.isDestroyed) return;
        this.task = null;
        this.onError(error);
      });
  }

  private show(buffer: HTMLCanvasElement, target: Target) {
    const { canvas } = this;
    canvas.width = buffer.width;
    canvas.height = buffer.height;
    canvas.style.width = `${target.size.width}px`;
    canvas.style.height = `${target.size.height}px`;
    canvas.getContext('2d')?.drawImage(buffer, 0, 0);
    this.drawn = target;
    this.place();
  }
}
