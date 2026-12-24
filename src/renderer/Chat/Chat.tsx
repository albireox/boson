/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Chat.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography } from '@mui/material';
import { Bell, BellOff } from 'lucide-react';
import { BosonHeader, HeaderIconButton } from 'renderer/components';
import { useStore } from 'renderer/hooks';
import MessageInput from './MessageInput';
import MessageList from './MessageList';
import useMessages from './useMessages';

export default function Chat() {
  const messages = useMessages();
  const [notifications, setNotifications] =
    useStore<boolean>('chat.notifications');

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
        <Typography variant='h6' noWrap sx={{ flexGrow: 1 }}>
          Chat
        </Typography>
        <HeaderIconButton
          Icon={notifications ? Bell : BellOff}
          label={
            notifications ? 'Turn notifications off' : 'Turn notifications on'
          }
          onClick={() => setNotifications(!notifications)}
        />
      </BosonHeader>
      <MessageList messages={messages} />
      <MessageInput />
    </Box>
  );
}
