/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-17
 *  @Filename: ConnectionProfile.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, Card, Stack, Typography } from '@mui/material';
import React from 'react';
import { connect, store } from 'renderer/api';
import { StatusBadge } from 'renderer/Components';
import { useStore } from 'renderer/hooks';
import EditProfileDialog from './EditProfileDialog';
import type ProfileType from './ProfileType';
import { SERVER_NAMES } from './profile';

export type ConnectionProfileCartProps = {
  name: string;
  profile: ProfileType;
};

export default function ConnectionProfileCard(
  props: ConnectionProfileCartProps
) {
  const { name, profile } = props;
  const { serverType, observatory, user, host, port, virtualHost, program } =
    profile;

  const [openEdit, setOpenEdit] = React.useState<boolean>(false);

  const [currentProfileName] = useStore<string>('connection.name');

  // The profiles included with boson cannot be deleted, only restored.
  const isDefault = store.hasDefault(`profiles.${name}`);

  const handleUse = () => {
    store.set('connection', { name, ...profile });
    connect().catch(console.error);
  };

  return (
    <>
      <Card sx={{ borderRadius: 1.5 }}>
        <Stack spacing={0.25} sx={{ px: 2, pt: 1.5 }}>
          <Stack
            direction='row'
            spacing={1}
            sx={{ alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Typography variant='body1' sx={{ fontWeight: 600 }} noWrap>
              {name}
            </Typography>
            {name === currentProfileName && (
              <StatusBadge text='Active' color='success' />
            )}
          </Stack>
          <Typography variant='body2' sx={{ color: 'text.secondary', pb: 1 }}>
            {observatory} ({SERVER_NAMES[serverType]})
          </Typography>
          <Typography variant='caption' noWrap>
            {user && `${user} @ `}
            {host}:{port}
          </Typography>
          <Typography variant='caption' noWrap>
            {serverType === 'tron'
              ? `Program: ${program}`
              : `Virtual host: ${virtualHost}`}
          </Typography>
        </Stack>
        <Stack
          direction='row'
          spacing={0.5}
          sx={{ justifyContent: 'flex-end', p: 1 }}
        >
          <Button
            size='small'
            variant='text'
            onClick={() => store.delete(`profiles.${name}`)}
          >
            {isDefault ? 'Reset' : 'Delete'}
          </Button>
          <Button size='small' variant='text' onClick={() => setOpenEdit(true)}>
            Edit
          </Button>
          <Button size='small' onClick={handleUse}>
            Use
          </Button>
        </Stack>
      </Card>
      <EditProfileDialog
        profile={profile}
        name={name}
        open={openEdit}
        closer={() => setOpenEdit(false)}
      />
    </>
  );
}
