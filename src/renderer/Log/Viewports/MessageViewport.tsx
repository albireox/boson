/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: MessageViewport.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import React from 'react';
import type { VirtuosoHandle } from 'react-virtuoso';
import type { ViewportRefType } from '..';
import { useFilteredReplies } from '../replies';
import VirtuosoViewport from './VirtuosoViewport';

interface MessageViewportProps {
  ref?: React.Ref<ViewportRefType>;
}

export default function MessageViewport({ ref }: MessageViewportProps) {
  const filtered = useFilteredReplies();

  const [isScrolling, setIsScrolling] = React.useState(false);
  const [isAtBottom, setIsAtBottom] = React.useState(true);

  const virtuoso = React.useRef<VirtuosoHandle>(null);

  const gotoBottom = React.useCallback(
    () => virtuoso.current?.scrollToIndex({ index: 'LAST', align: 'end' }),
    []
  );

  React.useImperativeHandle(ref, () => ({ gotoBottom }), [gotoBottom]);

  React.useEffect(() => {
    // When new messages are added react-virtuoso sometimes doesn't fully scroll
    // to bottom and the last line is slightly trimmed. I think this is due to
    // imperfect calculation of the items height and how that fits the viewport.
    // If there are new messages and we are at bottom and not scrolling, this
    // forces a new go to bottom after a short delay.

    if (!isAtBottom || isScrolling) return () => {};

    const timeout = setTimeout(gotoBottom, 30);

    return () => clearTimeout(timeout);
  }, [isAtBottom, isScrolling, filtered, gotoBottom]);

  React.useEffect(() => {
    // When the initial messages load the scroll does not always go to the
    // bottom. This runs only once when the window loads, after a delay, and
    // sends the viewport to the bottom.

    const timeout = setTimeout(gotoBottom, 1000);

    return () => clearTimeout(timeout);
  }, [gotoBottom]);

  return (
    <VirtuosoViewport
      ref={virtuoso}
      data={filtered}
      onIsScrolling={setIsScrolling}
      onIsAtBottomState={setIsAtBottom}
    />
  );
}
