/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: useView.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { FULL_VIEW, pan, type View, zoomAt } from './view';

/** WebKit uses these events when the user pinches the trackpad. */
interface GestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

interface Position {
  clientX: number;
  clientY: number;
}

interface Drag {
  last: Position;
  /** It is still a click until the pointer moves a few pixels. */
  moved: boolean;
}

const CLICK_DISTANCE = 4;

/**
 * Zooms with the wheel, or pinching, and moves by dragging, as in `fits-viewer`. Returns
 * the properties for the element. `onChange` is called before the user changes the view.
 */
export default function useView(onChange: () => void) {
  const [view, setView] = React.useState<View>(FULL_VIEW);
  const [isDragging, setIsDragging] = React.useState(false);
  const ref = React.useRef<SVGSVGElement>(null);
  const drag = React.useRef<Drag | null>(null);

  const handleZoom = React.useEffectEvent(
    (factor: number, { clientX, clientY }: Position) => {
      const box = ref.current?.getBoundingClientRect();
      if (!box?.width) return;
      onChange();
      const point = {
        x: (clientX - box.left) / box.width - 0.5,
        y: (clientY - box.top) / box.height - 0.5,
      };
      setView((current) => zoomAt(current, factor, point));
    }
  );

  // React adds these events as passive, and then the page would also scroll or zoom.
  React.useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    let lastScale = 1;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      // Some mice use lines instead of pixels. When pinching, which sets ctrlKey, the
      // values are smaller.
      const delta = event.deltaY * (event.deltaMode === 0 ? 1 : 20);
      if (delta === 0) return;
      const speed = event.ctrlKey ? 0.01 : 0.002;
      handleZoom(Math.exp(-delta * speed), event);
    };
    const handleGesture = (event: Event) => {
      event.preventDefault();
      const gesture = event as GestureEvent;
      if (event.type === 'gesturechange') {
        handleZoom(gesture.scale / lastScale, gesture);
      }
      lastScale = gesture.scale;
    };

    const controller = new AbortController();
    const options = { signal: controller.signal, passive: false };
    element.addEventListener('wheel', handleWheel, options);
    element.addEventListener('gesturestart', handleGesture, options);
    element.addEventListener('gesturechange', handleGesture, options);
    return () => controller.abort();
  }, []);

  const isZoomed = view.zoom > 1;

  const handlePointerUp = () => {
    setIsDragging(false);
    // The click arrives later.
    if (drag.current?.moved) setTimeout(() => (drag.current = null));
    else drag.current = null;
  };

  const handlers = {
    onPointerDown: ({ button, clientX, clientY }: React.PointerEvent) => {
      if (button !== 0 || !isZoomed) return;
      drag.current = { last: { clientX, clientY }, moved: false };
    },
    /** Returns whether it is moving the diagram. */
    onPointerMove: (event: React.PointerEvent<Element>) => {
      const { current } = drag;
      const box = ref.current?.getBoundingClientRect();
      if (!current || !box?.width) return false;
      const { clientX, clientY } = event;
      const dx = clientX - current.last.clientX;
      const dy = clientY - current.last.clientY;
      if (!current.moved) {
        if (Math.hypot(dx, dy) < CLICK_DISTANCE) return false;
        // Not before, since then the clicks would not be in the robots.
        event.currentTarget.setPointerCapture(event.pointerId);
        current.moved = true;
        setIsDragging(true);
        onChange();
      }
      current.last = { clientX, clientY };
      setView((previous) => pan(previous, dx / box.width, dy / box.height));
      return true;
    },
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerUp,
    onPointerLeave: () => {
      // The button may be released outside.
      if (!drag.current?.moved) drag.current = null;
    },
    /** Moving the diagram is not a click. */
    onClickCapture: (event: React.MouseEvent) => {
      if (drag.current?.moved) event.stopPropagation();
    },
  };

  return { ref, view, setView, isZoomed, isDragging, handlers };
}
