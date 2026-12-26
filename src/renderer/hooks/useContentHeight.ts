/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: useContentHeight.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import { setContentHeight } from 'renderer/api';

/**
 * Limits the height of the window to what is needed to show all of something. Returns the
 * refs for the element that scrolls and for its contents, which must include the margins.
 */
export default function useContentHeight() {
  const outer = React.useRef<HTMLDivElement>(null);
  const inner = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const container = outer.current;
    const content = inner.current;
    if (!container || !content) return undefined;

    let last = 0;
    const observer = new ResizeObserver(() => {
      // The rest of the window, such as the header, has a fixed height.
      const rest = window.innerHeight - container.clientHeight;
      const height = Math.ceil(rest + content.getBoundingClientRect().height);
      if (height === last) return;
      last = height;
      setContentHeight(height).catch(console.error);
    });
    observer.observe(container);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return { outer, inner };
}
