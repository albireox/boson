/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: MessageViewport.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, useTheme } from '@mui/material';
import React from 'react';
import { type Components, Virtuoso } from 'react-virtuoso';
import type { Reply } from 'renderer/api';
import { useLogConfig } from '../useLogConfig';
import { useFilteredReplies } from '../replies';
import Follower from './Follower';
import Message, { MESSAGE_LINE_HEIGHT, getMessageStyle } from './Message';

const INPUT_EVENTS = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;

const COMPONENTS: Components<Reply> = {
  // In macOS the horizontal scroll bar is drawn over the last line.
  Footer: () => <div style={{ height: 12 }} />,
};

/** Keeps the element at the bottom unless the user scrolls up. */
function useFollower(scroller: HTMLElement | null) {
  const [follower] = React.useState(() => new Follower());

  React.useLayoutEffect(() => {
    follower.attach(scroller);
    if (!scroller) return undefined;

    const options = { passive: true };
    scroller.addEventListener('scroll', follower.update, options);
    INPUT_EVENTS.forEach((name) =>
      scroller.addEventListener(name, follower.onInput, options)
    );
    const observer = new ResizeObserver(follower.keepAtBottom);
    observer.observe(scroller);
    // `totalListHeightChanged` is called before the height changes in the page. The
    // messages that are not rendered are part of the padding of the list.
    const list = scroller.querySelector('[data-testid="virtuoso-item-list"]');
    if (list) observer.observe(list, { box: 'border-box' });

    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', follower.update);
      INPUT_EVENTS.forEach((name) =>
        scroller.removeEventListener(name, follower.onInput)
      );
    };
  }, [follower, scroller]);

  return follower;
}

export interface MessageViewportHandle {
  gotoBottom: () => void;
}

interface MessageViewportProps {
  ref?: React.Ref<MessageViewportHandle>;
  /** Whether its tab is selected. */
  isActive: boolean;
  /** The last reply that has been cleared. */
  clearedId: number;
}

export default function MessageViewport(props: MessageViewportProps) {
  const { ref, isActive, clearedId } = props;
  const replies = useFilteredReplies(isActive, clearedId);
  const theme = useTheme();
  const { config } = useLogConfig();
  const { wrap, searchText, searchUseRegEx, highlightCommands } = config;

  const [scroller, setScroller] = React.useState<HTMLElement | null>(null);
  const follower = useFollower(scroller);
  const { gotoBottom, keepAtBottom } = follower;

  React.useImperativeHandle(ref, () => ({ gotoBottom }), [gotoBottom]);

  // The list changes its size later, after measuring the messages.
  React.useLayoutEffect(keepAtBottom, [keepAtBottom, replies, wrap]);

  const handleScroller = React.useCallback(
    (element: HTMLElement | Window | null) =>
      setScroller(element instanceof HTMLElement ? element : null),
    []
  );

  // It must not change with each message, or all of them would be rendered again.
  const renderMessage = React.useCallback(
    (_: number, reply: Reply) => (
      <Message
        reply={reply}
        theme={theme}
        searchText={searchText}
        searchUseRegEx={searchUseRegEx}
        highlightCommands={highlightCommands}
      />
    ),
    [theme, searchText, searchUseRegEx, highlightCommands]
  );

  return (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        // It keeps its size, so that it stays in the same position.
        visibility: isActive ? 'visible' : 'hidden',
        '& p': getMessageStyle(wrap),
      }}
    >
      <Virtuoso
        style={{ height: '100%' }}
        scrollerRef={handleScroller}
        data={replies}
        computeItemKey={(_, reply) => reply.id}
        itemContent={renderMessage}
        components={COMPONENTS}
        alignToBottom
        defaultItemHeight={MESSAGE_LINE_HEIGHT}
        increaseViewportBy={200}
      />
    </Box>
  );
}
