/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FitsViewer.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { colorize, createColorTable } from './colorize';
import type { ColormapName } from './colormaps';
import { getLimits, type Limits, type LimitsName } from './limits';
import type { FitsImage } from './readImage';
import { createScale, type Scale, type ScaleName } from './scales';
import {
  constrain,
  getFitView,
  pan,
  type Point,
  type Size,
  toElement,
  toImage,
  type View,
  zoomAt,
} from './view';

/** How to show the values. */
export interface Settings {
  colormap: ColormapName;
  scale: ScaleName;
  /** The values with the first and last colours, or how to choose them. */
  limits: LimitsName | Limits;
}

export interface Pixel {
  /** The position. As usual in FITS, the centre of the first pixel is (1, 1). */
  x: number;
  y: number;
  value: number;
}

export interface FitsViewerOptions extends Partial<Settings> {
  /** Called with the pixel under the pointer, or `null` if there is none. */
  onPixel?: (pixel: Pixel | null) => void;
}

/** WebKit uses these events when the user pinches the trackpad. */
interface GestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

interface Drag {
  action: 'pan' | 'contrast';
  last: Point;
  /** It is still a click until the pointer moves a few pixels. */
  moved: boolean;
}

const CLICK_DISTANCE = 4;

const DEFAULT_CONTRAST = { contrast: 1, bias: 0.5 };

/**
 * Shows an image in an element of the page, and fills it. Drag to move the image, use the
 * wheel or pinch to zoom, and drag with the right button (or Ctrl or Shift) to change the
 * contrast.
 */
export default class FitsViewer {
  private readonly container: HTMLElement;

  private readonly canvas = document.createElement('canvas');

  /** The whole image, with one pixel for each of its pixels. */
  private readonly source = document.createElement('canvas');

  private readonly observer: ResizeObserver;

  private readonly listeners = new AbortController();

  private readonly onPixel?: (pixel: Pixel | null) => void;

  private settings: Settings;

  private image: FitsImage | null = null;

  /** Do not depend on the contrast, which can change many times per second. */
  private limits: Limits | null = null;

  private scale: Scale | null = null;

  private contrast = DEFAULT_CONTRAST;

  /** `null` to show all the image, also when the size changes. */
  private view: View | null = null;

  private size: Size = { width: 0, height: 0 };

  private drag: Drag | null = null;

  private pointer: Point | null = null;

  private gestureScale = 1;

  private frame: number | null = null;

  private needsColors = false;

  constructor(container: HTMLElement, options: FitsViewerOptions = {}) {
    const { onPixel, ...settings } = options;
    this.container = container;
    this.onPixel = onPixel;
    this.settings = {
      colormap: 'grey',
      scale: 'linear',
      limits: 'zscale',
      ...settings,
    };

    const { style } = this.canvas;
    style.display = 'block';
    style.width = '100%';
    style.height = '100%';
    style.touchAction = 'none';
    container.append(this.canvas);
    this.addListeners();

    this.observer = new ResizeObserver(this.handleResize);
    this.observer.observe(container);
    this.handleResize();
  }

  /** Removes the viewer from the page. It cannot be used again. */
  destroy() {
    this.listeners.abort();
    this.observer.disconnect();
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.image = null;
    this.scale = null;
    this.canvas.remove();
    // WebKit keeps the memory of the canvases for some time if they are not empty.
    for (const canvas of [this.canvas, this.source]) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  /** Shows another image. Keeps the zoom if it has the same size as the previous one. */
  setImage(image: FitsImage | null) {
    const isSameSize =
      image?.width === this.source.width && image.height === this.source.height;
    if (!isSameSize) {
      this.view = null;
      this.source.width = image?.width ?? 0;
      this.source.height = image?.height ?? 0;
    }
    this.image = image;
    this.updateScale();
  }

  setSettings(settings: Partial<Settings>) {
    this.settings = { ...this.settings, ...settings };
    this.updateScale();
  }

  /** The values with the first and last colours. */
  getLimits() {
    return this.limits;
  }

  /** Multiplies the zoom. The centre does not change. */
  zoomBy(factor: number) {
    this.zoomAt(factor);
  }

  /** Shows all the image. */
  zoomToFit() {
    this.view = null;
    this.requestDraw();
  }

  /** Restores the zoom, the position, and the contrast. */
  reset() {
    this.contrast = DEFAULT_CONTRAST;
    this.needsColors = true;
    this.zoomToFit();
  }

  private getView() {
    return this.view ?? getFitView(this.source, this.size);
  }

  private zoomAt(factor: number, point?: Point) {
    if (!this.image || !this.size.width) return;
    const view = zoomAt(this.getView(), this.source, this.size, factor, point);
    // If it shows all the image, keep doing it when the size changes.
    const fit = getFitView(this.source, this.size);
    this.view = view.zoom > fit.zoom ? view : null;
    this.requestDraw();
  }

  private updateScale() {
    this.limits = null;
    this.scale = null;
    if (this.image) {
      const { limits, scale } = this.settings;
      this.limits = Array.isArray(limits)
        ? limits
        : getLimits(this.image, limits);
      this.scale = createScale(scale, this.image.pixels, this.limits);
    }
    this.needsColors = true;
    this.requestDraw();
  }

  private requestDraw() {
    this.frame ??= requestAnimationFrame(() => {
      this.frame = null;
      this.draw();
      this.reportPixel();
    });
  }

  private draw() {
    // Nothing to do while it is hidden.
    if (!this.size.width) return;
    const context = this.canvas.getContext('2d');
    if (!context) return;

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.image) return;
    if (this.needsColors) this.updateColors();

    const view = this.getView();
    const ratio = this.canvas.width / this.size.width;
    const zoom = view.zoom * ratio;
    const origin = toElement(view, this.size, { x: 0, y: 0 });
    // Show the pixels as squares, but do not skip them if the image is reduced.
    context.imageSmoothingEnabled = zoom < 1;
    context.imageSmoothingQuality = 'high';
    context.setTransform(zoom, 0, 0, zoom, origin.x * ratio, origin.y * ratio);
    context.drawImage(this.source, 0, 0);
  }

  private updateColors() {
    const context = this.source.getContext('2d');
    if (!context || !this.image || !this.limits || !this.scale) return;

    const table = createColorTable(
      this.settings.colormap,
      this.scale,
      this.contrast
    );
    const output = context.createImageData(this.image.width, this.image.height);
    colorize(
      this.image,
      this.limits,
      table,
      new Uint32Array(output.data.buffer)
    );
    context.putImageData(output, 0, 0);
    this.needsColors = false;
  }

  private readonly handleResize = () => {
    const { clientWidth: width, clientHeight: height } = this.container;
    const ratio = window.devicePixelRatio || 1;
    // Keep the last size while it is hidden.
    if (!width || !height) return;

    const size = { width, height };
    if (this.view) {
      // Show the same part of the image.
      const zoom = this.view.zoom * (width / this.size.width);
      this.view = constrain({ ...this.view, zoom }, this.source, size);
    }
    this.size = size;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    // Changing the size clears the canvas. Drawing now prevents it from flickering.
    this.draw();
  };

  private getPoint(event: { clientX: number; clientY: number }): Point {
    const { left, top } = this.canvas.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  }

  private reportPixel() {
    if (this.onPixel) this.onPixel(this.getPixel());
  }

  /** The pixel under the pointer. */
  private getPixel(): Pixel | null {
    if (!this.image || !this.pointer || !this.size.width) return null;
    const { width, height, pixels } = this.image;
    const { x, y } = toImage(this.getView(), this.size, this.pointer);
    const column = Math.floor(x);
    const row = height - 1 - Math.floor(y);
    if (column < 0 || column >= width || row < 0 || row >= height) return null;
    return {
      x: x + 0.5,
      y: height - y + 0.5,
      value: pixels[row * width + column],
    };
  }

  private addListeners() {
    const { canvas } = this;
    const { signal } = this.listeners;
    canvas.addEventListener('pointerdown', this.handlePointerDown, { signal });
    canvas.addEventListener('pointermove', this.handlePointerMove, { signal });
    canvas.addEventListener('pointerup', this.handlePointerUp, { signal });
    canvas.addEventListener('pointercancel', this.handlePointerUp, { signal });
    canvas.addEventListener('pointerleave', this.handlePointerLeave, {
      signal,
    });
    canvas.addEventListener('click', this.handleClick, { signal });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault(), {
      signal,
    });

    const options = { signal, passive: false };
    canvas.addEventListener('wheel', this.handleWheel, options);
    canvas.addEventListener('gesturestart', this.handleGesture, options);
    canvas.addEventListener('gesturechange', this.handleGesture, options);
  }

  private readonly handlePointerDown = (event: PointerEvent) => {
    if (!this.image || (event.button !== 0 && event.button !== 2)) return;
    this.canvas.setPointerCapture(event.pointerId);
    const isSecondary = event.button === 2 || event.ctrlKey || event.shiftKey;
    this.drag = {
      action: isSecondary ? 'contrast' : 'pan',
      last: this.getPoint(event),
      moved: false,
    };
  };

  private readonly handlePointerMove = (event: PointerEvent) => {
    this.pointer = this.getPoint(event);
    if (this.drag) this.updateDrag(this.drag, this.pointer);
    else this.reportPixel();
  };

  private updateDrag(drag: Drag, point: Point) {
    const dx = point.x - drag.last.x;
    const dy = point.y - drag.last.y;
    if (!drag.moved && Math.hypot(dx, dy) < CLICK_DISTANCE) return;

    drag.moved = true;
    if (drag.action === 'pan') this.canvas.style.cursor = 'grabbing';
    drag.last = point;
    if (drag.action === 'pan') {
      this.view = pan(this.getView(), this.source, this.size, dx, dy);
    } else {
      // Horizontally moves the colours, and vertically changes the contrast.
      const { contrast, bias } = this.contrast;
      const change = 8 ** (-dy / this.size.height);
      this.contrast = {
        contrast: Math.max(0.1, Math.min(20, contrast * change)),
        bias: Math.max(0, Math.min(1, bias + dx / this.size.width)),
      };
      this.needsColors = true;
    }
    this.requestDraw();
  }

  private readonly handlePointerUp = () => {
    this.canvas.style.cursor = '';
    // The click arrives later.
    if (!this.drag?.moved) this.drag = null;
    else setTimeout(() => (this.drag = null));
  };

  private readonly handlePointerLeave = () => {
    this.pointer = null;
    this.reportPixel();
  };

  /** Moving the image is not a click in the element. */
  private readonly handleClick = (event: MouseEvent) => {
    if (this.drag?.moved) event.stopPropagation();
  };

  private readonly handleWheel = (event: WheelEvent) => {
    if (!this.image) return;
    event.preventDefault();
    // Some browsers and mice use lines instead of pixels. When pinching, which sets
    // ctrlKey, the values are smaller.
    const delta = event.deltaY * (event.deltaMode === 0 ? 1 : 20);
    const speed = event.ctrlKey ? 0.01 : 0.002;
    this.zoomAt(Math.exp(-delta * speed), this.getPoint(event));
  };

  private readonly handleGesture = (event: Event) => {
    event.preventDefault();
    const gesture = event as GestureEvent;
    if (event.type === 'gesturechange') {
      this.zoomAt(gesture.scale / this.gestureScale, this.getPoint(gesture));
    }
    this.gestureScale = gesture.scale;
  };
}
