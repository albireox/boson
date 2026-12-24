/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-17
 *  @Filename: ConnectionProfile.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import VerifiedIcon from '@mui/icons-material/Verified';
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import React from 'react';
import { connect, store } from 'renderer/api';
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
      <Card variant='outlined' sx={{ width: 250, overflow: 'hidden' }}>
        <CardContent>
          <Stack direction='row'>
            <Typography variant='h5' component='div' noWrap>
              {name}
            </Typography>
            <Box sx={{ flexGrow: 1 }} />
            {name === currentProfileName && (
              <Tooltip title='This profile is active'>
                <VerifiedIcon color='primary' />
              </Tooltip>
            )}
          </Stack>
          <Typography sx={{ mb: 1.5, color: 'text.secondary' }}>
            {observatory} ({SERVER_NAMES[serverType]})
          </Typography>
          <Typography variant='body2' noWrap>
            {user && `${user} @ `}
            {host}:{port}
          </Typography>
          <Typography variant='body2' noWrap>
            {serverType === 'tron'
              ? `Program: ${program}`
              : `Virtual host: ${virtualHost}`}
          </Typography>
        </CardContent>
        <CardActions sx={{ justifyContent: 'right' }} disableSpacing>
          <Button
            size='small'
            sx={{ minWidth: 48 }}
            onClick={() => store.delete(`profiles.${name}`)}
          >
            {isDefault ? 'Reset' : 'Delete'}
          </Button>
          <Button
            size='small'
            sx={{ minWidth: 48 }}
            onClick={() => setOpenEdit(true)}
          >
            Edit
          </Button>
          <Button size='small' sx={{ minWidth: 48 }} onClick={handleUse}>
            Use
          </Button>
        </CardActions>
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
