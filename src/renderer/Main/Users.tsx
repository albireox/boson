/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Users.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Avatar, Box, Card, Chip, Stack, Typography } from '@mui/material';
import React from 'react';
import {
  type ConnectionStatus,
  getKeywordHistory,
  type Keyword,
} from 'renderer/api';
import { useKeywords } from 'renderer/hooks';
import { getUsers, type User } from './userList';

function UserCard({ user, isMe }: { user: User; isMe: boolean }) {
  const details = [user.program, user.client, user.platform].filter(Boolean);

  return (
    <Card
      component='li'
      sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25 }}
    >
      <Avatar
        aria-hidden
        sx={{
          width: 32,
          height: 32,
          typography: 'body1',
          bgcolor: 'action.selected',
          color: 'text.primary',
        }}
      >
        {user.name.charAt(0).toUpperCase()}
      </Avatar>
      <Box sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        <Typography variant='body1'>{user.name}</Typography>
        <Typography variant='caption' color='text.secondary' component='p'>
          {details.join(' · ')}
        </Typography>
      </Box>
      {isMe && <Chip label='You' />}
    </Card>
  );
}

/** The users connected to the server, if it reports them. */
export default function Users({ status }: { status: ConnectionStatus | null }) {
  const keywords = useKeywords(['hub.users', 'hub.user']);
  const users = keywords['hub.users'];
  const lastUser = keywords['hub.user'];

  // The details of each user are different values of the same keyword.
  const [info, setInfo] = React.useState<Keyword[]>([]);
  React.useEffect(() => {
    let active = true;
    getKeywordHistory('hub.user')
      .then((history) => {
        if (active) setInfo(history);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [users, lastUser]);

  const connected = status?.state === 'connected';
  const list = connected ? getUsers(users, info) : [];

  if (list.length === 0) {
    return (
      <Typography color='text.secondary' sx={{ textAlign: 'center', py: 3 }}>
        {connected
          ? 'The server has not reported any users'
          : 'boson is not connected'}
      </Typography>
    );
  }

  return (
    <Stack
      component='ul'
      spacing={1}
      sx={{ m: 0, p: 0, mx: 'auto', maxWidth: 480 }}
    >
      {list.map((user) => (
        <UserCard key={user.id} user={user} isMe={user.id === status?.user} />
      ))}
    </Stack>
  );
}
