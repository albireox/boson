/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: ChatTab.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Stack } from '@mui/material';
import { ExternalLink } from 'lucide-react';
import { openWindow } from 'renderer/api';
import { HeaderIconButton } from 'renderer/components';
import MessageInput, { type MessageInputProps } from './MessageInput';
import MessageList from './MessageList';
import NotificationsButton from './NotificationsButton';
import useMessages from './useMessages';

/** The chat in the main window, while it does not have its own. */
export default function ChatTab(props: MessageInputProps) {
  const messages = useMessages();

  return (
    <>
      <Stack
        direction='row'
        spacing={0.5}
        sx={{ flexShrink: 0, justifyContent: 'flex-end', px: 1.5, pt: 0.75 }}
      >
        <NotificationsButton />
        <HeaderIconButton
          Icon={ExternalLink}
          label='Open in a new window'
          onClick={() => openWindow('chat')}
        />
      </Stack>
      <MessageList messages={messages} />
      <MessageInput {...props} />
    </>
  );
}
