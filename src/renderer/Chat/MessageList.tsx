/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: MessageList.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Avatar, Box, Link, Stack, Tooltip, Typography } from '@mui/material';
import React from 'react';
import { openLink } from 'renderer/api';
import { useFeedback } from 'renderer/hooks';
import {
  formatMessageTime,
  type GroupedMessage,
  groupMessages,
  type Message,
  splitLinks,
} from './messages';

/** Closer to the bottom than this the user is following the chat, in pixels. */
const SCROLL_MARGIN = 20;

/** It is not an `<a>`, so that the page can never be opened in the window. */
function MessageLink({ url }: { url: string }) {
  const { showError } = useFeedback();
  const open = () => openLink(url).catch(showError);

  return (
    <Link
      component='span'
      role='link'
      tabIndex={0}
      color='inherit'
      underline='always'
      onClick={open}
      onKeyDown={(event) => event.key === 'Enter' && void open()}
      sx={{ cursor: 'pointer' }}
    >
      {url}
    </Link>
  );
}

const Bubble = React.memo(function Bubble({
  text,
  date,
  author,
  mine,
  first,
  last,
}: GroupedMessage) {
  return (
    <Stack
      direction={mine ? 'row-reverse' : 'row'}
      spacing={1}
      useFlexGap
      sx={{ alignItems: 'flex-end', mb: last ? 1.5 : 0.5, flexShrink: 0 }}
    >
      <Box sx={{ width: 26, flexShrink: 0 }}>
        {last && (
          <Tooltip title={author}>
            <Avatar
              sx={{
                width: 26,
                height: 26,
                typography: 'caption',
                bgcolor: 'action.selected',
                color: 'text.primary',
              }}
            >
              {author[0].toUpperCase()}
            </Avatar>
          </Tooltip>
        )}
      </Box>
      <Stack
        sx={{
          alignItems: mine ? 'flex-end' : 'flex-start',
          minWidth: 0,
          maxWidth: '75%',
        }}
      >
        {first && (
          <Typography
            variant='caption'
            color='textSecondary'
            sx={{ px: 0.5, fontFamily: 'fontFamily' }}
          >
            {author} · {formatMessageTime(date)}
          </Typography>
        )}
        <Tooltip title={new Date(date).toUTCString()}>
          <Box
            data-testid='message'
            sx={{
              px: 1.5,
              py: 0.75,
              border: 1,
              borderColor: mine ? 'transparent' : 'divider',
              borderRadius: 1.5,
              bgcolor: mine ? 'ownMessage.main' : 'background.paper',
              color: mine ? 'ownMessage.contrastText' : 'text.primary',
              typography: 'body1',
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              userSelect: 'text',
            }}
          >
            {splitLinks(text).map((part, index) =>
              part.isLink ? (
                <MessageLink key={index} url={part.text} />
              ) : (
                part.text
              )
            )}
          </Box>
        </Tooltip>
      </Stack>
    </Stack>
  );
});

/** The messages, with the newest at the bottom, where the scroll stays. */
export default function MessageList({ messages }: { messages: Message[] }) {
  const grouped = React.useMemo(() => groupMessages(messages), [messages]);
  const ref = React.useRef<HTMLDivElement>(null);
  const height = React.useRef(0);
  const lastMine = messages.findLast(({ mine }) => mine)?.id;
  const previousMine = React.useRef(lastMine);

  // Do not move what the user is reading when there are new messages, unless they have
  // just sent one. The scroll is zero at the bottom, and negative above it.
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (previousMine.current !== lastMine) element.scrollTop = 0;
    else if (element.scrollTop < -SCROLL_MARGIN)
      element.scrollTop -= element.scrollHeight - height.current;
    previousMine.current = lastMine;
    height.current = element.scrollHeight;
  }, [grouped, lastMine]);

  return (
    <Box
      ref={ref}
      onScroll={({ currentTarget }) => {
        height.current = currentTarget.scrollHeight;
      }}
      sx={{
        display: 'flex',
        flexDirection: 'column-reverse',
        flexGrow: 1,
        minHeight: 0,
        overflowY: 'auto',
        // It is done above, since not all the browsers do it.
        overflowAnchor: 'none',
        px: 2,
        pt: 1,
      }}
    >
      {/* Keeps the first messages at the top when there are only a few. */}
      <Box sx={{ mb: 'auto' }}>
        {grouped.length === 0 && (
          <Typography color='textSecondary' sx={{ textAlign: 'center', py: 3 }}>
            No messages yet
          </Typography>
        )}
        {grouped.map((message) => (
          <Bubble key={message.id} {...message} />
        ))}
      </Box>
    </Box>
  );
}
