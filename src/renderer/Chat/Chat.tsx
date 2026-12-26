/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Chat.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import React from 'react';
import { BosonHeader, WindowTitle } from 'renderer/components';
import MessageInput from './MessageInput';
import MessageList from './MessageList';
import NotificationsButton from './NotificationsButton';
import useMessages from './useMessages';

/** The window of the chat. */
export default function Chat() {
  const messages = useMessages();
  const [draft, setDraft] = React.useState('');

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Chat</WindowTitle>
        <NotificationsButton />
      </BosonHeader>
      <MessageList messages={messages} />
      <MessageInput value={draft} onChange={setDraft} />
    </Box>
  );
}
