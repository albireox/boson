/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: MessageList.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Avatar, Box, Stack, Tooltip, Typography } from '@mui/material';
import React from 'react';
import { type GroupedMessage, groupMessages, type Message } from './messages';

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
            {author}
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
            {text}
          </Box>
        </Tooltip>
      </Stack>
    </Stack>
  );
});

/** The messages, with the newest at the bottom, where the scroll stays. */
export default function MessageList({ messages }: { messages: Message[] }) {
  const grouped = React.useMemo(() => groupMessages(messages), [messages]);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column-reverse',
        flexGrow: 1,
        minHeight: 0,
        overflowY: 'auto',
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
