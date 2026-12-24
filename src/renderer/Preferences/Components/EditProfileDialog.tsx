/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-18
 *  @Filename: EditConnectionProfile.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  TextField,
  type TextFieldProps,
} from '@mui/material';
import React from 'react';
import { setPassword as savePassword, store } from 'renderer/api';
import type ProfileType from './ProfileType';
import { parsePort } from './port';

export type EditProfileDialogProps = {
  /** The profile to edit. If missing creates a new one. */
  name?: string;
  profile?: ProfileType;
  open: boolean;
  closer: () => void;
};

const NEW_PROFILE = {
  observatory: 'APO',
  user: '',
  host: '',
  port: 5672,
  virtualHost: '/',
};

function Field(props: TextFieldProps) {
  return (
    <TextField
      variant='standard'
      fullWidth
      {...props}
      slotProps={{ inputLabel: { shrink: true } }}
    />
  );
}

function ProfileForm(props: Omit<EditProfileDialogProps, 'open'>) {
  const { name, profile = NEW_PROFILE, closer } = props;

  const [newName, setNewName] = React.useState(name ?? '');
  const [observatory, setObservatory] = React.useState(profile.observatory);
  const [user, setUser] = React.useState(profile.user);
  const [password, setPassword] = React.useState('');
  const [host, setHost] = React.useState(profile.host);
  const [port, setPort] = React.useState(profile.port.toString());
  const [virtualHost, setVirtualHost] = React.useState(profile.virtualHost);

  const [verify, setVerify] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const isDefault = name !== undefined && store.hasDefault(`profiles.${name}`);
  const portNumber = parsePort(port);

  let nameError = '';
  if (newName === '') {
    nameError = 'Required';
  } else if (newName.includes('.')) {
    // It is used as a key in the configuration.
    nameError = 'The name cannot include dots';
  } else if (newName !== name && store.get(`profiles.${newName}`)) {
    nameError = 'There is already a profile with this name';
  }

  const handleOK = async () => {
    setVerify(true);

    if (nameError || !user || !host || !portNumber || !virtualHost) return;

    const newProfile = {
      observatory,
      user,
      host,
      port: portNumber,
      virtualHost,
    };

    if (password !== '') {
      try {
        const exchange = store.get<string>('connection.exchange');
        await savePassword({ ...newProfile, exchange }, password);
      } catch (reason) {
        setError(String(reason));
        return;
      }
    }

    if (name !== undefined && newName !== name) {
      store.delete(`profiles.${name}`);
    }
    store.set(`profiles.${newName}`, newProfile);

    closer();
  };

  return (
    <>
      <DialogTitle>{name ? `Edit profile ${name}` : 'New profile'}</DialogTitle>
      <DialogContent>
        <Grid container spacing={2}>
          <Grid size={9}>
            <Field
              autoFocus={!isDefault}
              disabled={isDefault}
              label='Profile name'
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              error={verify && nameError !== ''}
              helperText={verify && nameError}
            />
          </Grid>
          <Grid size={3}>
            <Field
              select
              label='Observatory'
              value={observatory}
              onChange={(event) => setObservatory(event.target.value)}
            >
              <MenuItem value='APO'>APO</MenuItem>
              <MenuItem value='LCO'>LCO</MenuItem>
            </Field>
          </Grid>
          <Grid size={6}>
            <Field
              label='User'
              value={user}
              onChange={(event) => setUser(event.target.value.trim())}
              error={verify && user === ''}
            />
          </Grid>
          <Grid size={6}>
            <Field
              label='Password'
              type='password'
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              helperText='Leave empty to not change it'
            />
          </Grid>
          <Grid size={6}>
            <Field
              label='Host'
              value={host}
              onChange={(event) => setHost(event.target.value.trim())}
              error={verify && host === ''}
            />
          </Grid>
          <Grid size={3}>
            <Field
              label='Port'
              value={port}
              onChange={(event) => setPort(event.target.value)}
              error={verify && portNumber === null}
            />
          </Grid>
          <Grid size={3}>
            <Field
              label='Virtual host'
              value={virtualHost}
              onChange={(event) => setVirtualHost(event.target.value.trim())}
              error={verify && virtualHost === ''}
            />
          </Grid>
        </Grid>
        {error && (
          <Alert severity='error' sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button
          variant='contained'
          disableElevation
          color='error'
          onClick={closer}
        >
          Cancel
        </Button>
        <Button variant='contained' onClick={handleOK} disableElevation>
          OK
        </Button>
      </DialogActions>
    </>
  );
}

export default function EditProfileDialog(props: EditProfileDialogProps) {
  const { open, ...rest } = props;

  return (
    <Dialog open={open} onClose={rest.closer} fullWidth>
      {/* Unmounted when closed, so it always starts with the current values. */}
      <ProfileForm {...rest} />
    </Dialog>
  );
}
