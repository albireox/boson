/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-14
 *  @Filename: ConnectionPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import AddIcon from '@mui/icons-material/Add';
import CachedIcon from '@mui/icons-material/Cached';
import {
  Alert,
  alpha,
  Divider,
  FormControl,
  IconButton,
  Radio,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import React from 'react';
import { type ConnectionSettings, connect, setPassword } from 'renderer/api';
import { useStore } from 'renderer/hooks';
import ConnectionProfileCard from '../Components/ConnectionProfileCard';
import EditProfileDialog from '../Components/EditProfileDialog';
import Pane from '../Components/Pane';
import PreferencesFormControlLabel from '../Components/PreferencesFormControlLabel';
import PreferencesRadioGroup from '../Components/PreferencesRadioGroup';
import type ProfileType from '../Components/ProfileType';
import TextInput, {
  BaseInputLabel,
  BaseTextInput,
  PortInput,
} from '../Components/TextInput';

interface PaneButtonProps {
  title: string;
  icon: React.ReactNode;
  onClick: () => void;
}

/** A round button to the right of the pane. */
function PaneButton({ title, icon, onClick }: PaneButtonProps) {
  return (
    <Tooltip title={title}>
      <IconButton
        sx={(theme) => ({
          color: theme.palette.text.secondary,
          border: `1px solid ${theme.palette.text.secondary}`,
          '&:hover': {
            color: theme.palette.action.active,
            border: `1px solid ${theme.palette.action.active}`,
            backgroundColor: alpha(theme.palette.action.active, 0.1),
          },
        })}
        onClick={onClick}
      >
        {icon}
      </IconButton>
    </Tooltip>
  );
}

function ConnectionDetails() {
  const [connection] = useStore<ConnectionSettings>('connection');
  const [password, setNewPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const reconnect = async () => {
    try {
      if (password !== '') await setPassword(connection, password);
      await connect();
      setNewPassword('');
      setError(null);
    } catch (reason) {
      setError(String(reason));
    }
  };

  return (
    <Pane title='Connection'>
      <Grid container>
        <Grid size={9}>
          <Grid container spacing={1}>
            <Grid size={6}>
              <TextInput fullWidth label='User' param='connection.user' />
            </Grid>
            <Grid size={6}>
              <FormControl variant='standard' fullWidth>
                <BaseInputLabel>PASSWORD</BaseInputLabel>
                <BaseTextInput
                  type='password'
                  placeholder='Unchanged'
                  value={password}
                  onChange={(event) => setNewPassword(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void reconnect();
                  }}
                  fullWidth
                />
              </FormControl>
            </Grid>
            <Grid size={6}>
              <TextInput fullWidth label='Host' param='connection.host' />
            </Grid>
            <Grid size={3}>
              <PortInput fullWidth label='Port' param='connection.port' />
            </Grid>
            <Grid size={3}>
              <TextInput
                fullWidth
                label='Virtual host'
                param='connection.virtualHost'
              />
            </Grid>
          </Grid>
          <Typography variant='body2' sx={{ color: 'text.secondary', pt: 2 }}>
            Changes are applied after reconnecting.
          </Typography>
          {error && (
            <Alert severity='error' sx={{ mt: 1 }}>
              {error}
            </Alert>
          )}
          <Divider sx={{ my: 4 }} />
        </Grid>
        <Grid size={3} sx={{ pl: 4 }}>
          <PaneButton
            title='Reconnect'
            icon={<CachedIcon />}
            onClick={() => void reconnect()}
          />
        </Grid>
      </Grid>
    </Pane>
  );
}

function ConnectionProfiles() {
  const [profiles] = useStore<Record<string, ProfileType>>('profiles');
  const [openNewProfile, setOpenNewProfile] = React.useState<boolean>(false);

  return (
    <Pane title='Profiles'>
      <Grid container direction='row'>
        <Grid container size={9} spacing={2}>
          {Object.entries(profiles).map(([name, profile]) => (
            <Grid key={name}>
              <ConnectionProfileCard profile={profile} name={name} />
            </Grid>
          ))}
        </Grid>
        <Grid size={3} sx={{ pl: 4 }}>
          <PaneButton
            title='New profile'
            icon={<AddIcon />}
            onClick={() => setOpenNewProfile(true)}
          />
        </Grid>
      </Grid>
      <EditProfileDialog
        open={openNewProfile}
        closer={() => setOpenNewProfile(false)}
      />
    </Pane>
  );
}

function Observatory() {
  const [observatory, setObservatory] = useStore<string>(
    'connection.observatory'
  );

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setObservatory(event.target.value);
  };

  return (
    <Pane title='Observatory'>
      <Grid container direction='row'>
        <Grid size={{ xs: 12, sm: 9, md: 9 }}>
          <Stack direction='column'>
            <FormControl fullWidth>
              <PreferencesRadioGroup
                value={observatory}
                onChange={handleChange}
              >
                <PreferencesFormControlLabel
                  value='APO'
                  control={<Radio />}
                  label='APO'
                />
                <PreferencesFormControlLabel
                  value='LCO'
                  control={<Radio />}
                  label='LCO'
                />
              </PreferencesRadioGroup>
            </FormControl>
            <Divider sx={{ my: 4 }} />
          </Stack>
        </Grid>
      </Grid>
    </Pane>
  );
}

export default function ConnectionPane() {
  return (
    <Stack>
      <Observatory />
      <ConnectionDetails />
      <ConnectionProfiles />
    </Stack>
  );
}
