/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-18
 *  @Filename: EditProfileDialog.tsx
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
import {
  setPassword as savePassword,
  type ServerType,
  store,
} from 'renderer/api';
import type { Profile } from 'renderer/profile';
import { parsePort } from './port';
import { getNewPort, NEW_PROFILE, SERVER_NAMES } from 'renderer/profile';

export type EditProfileDialogProps = {
  /** The profile to edit. If missing creates a new one. */
  name?: string;
  profile?: Profile;
  open: boolean;
  closer: () => void;
};

function Field(props: TextFieldProps) {
  return <TextField fullWidth {...props} />;
}

function ProfileForm(props: Omit<EditProfileDialogProps, 'open'>) {
  const { name, profile = NEW_PROFILE, closer } = props;

  const [newName, setNewName] = React.useState(name ?? '');
  const [serverType, setServerType] = React.useState(profile.serverType);
  const [observatory, setObservatory] = React.useState(profile.observatory);
  const [user, setUser] = React.useState(profile.user);
  const [password, setPassword] = React.useState('');
  const [host, setHost] = React.useState(profile.host);
  const [port, setPort] = React.useState(profile.port.toString());
  const [virtualHost, setVirtualHost] = React.useState(profile.virtualHost);
  const [program, setProgram] = React.useState(profile.program);
  const [httpHost, setHttpHost] = React.useState(profile.httpHost);
  const [httpPort, setHttpPort] = React.useState(profile.httpPort.toString());

  const [verify, setVerify] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const isDefault = name !== undefined && store.hasDefault(`profiles.${name}`);
  const portNumber = parsePort(port);
  const httpPortNumber = parsePort(httpPort);
  const isTron = serverType === 'tron';

  const handleServerType = (newType: ServerType) => {
    setServerType(newType);
    if (portNumber) {
      setPort(getNewPort(portNumber, serverType, newType).toString());
    }
  };

  let nameError = '';
  if (newName === '') {
    nameError = 'Required';
  } else if (newName.includes('.')) {
    // It is used as a key in the configuration.
    nameError = 'The name cannot include dots';
  } else if (newName !== name && store.get(`profiles.${newName}`)) {
    nameError = 'There is already a profile with this name';
  }

  const handleOk = async () => {
    setVerify(true);

    if (nameError || !user || !host || !portNumber || !httpPortNumber) return;
    if (isTron ? !program : !virtualHost) return;

    const newProfile: Profile = {
      serverType,
      observatory,
      user,
      host,
      port: portNumber,
      virtualHost,
      program,
      // It is usually the same computer.
      httpHost: httpHost || host,
      httpPort: httpPortNumber,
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
      <DialogTitle data-tauri-drag-region='deep'>
        {name ? `Edit profile ${name}` : 'New profile'}
      </DialogTitle>
      <DialogContent>
        <Grid container spacing={2}>
          <Grid size={6}>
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
              label='Server'
              value={serverType}
              onChange={(event) =>
                handleServerType(event.target.value as ServerType)
              }
            >
              {Object.entries(SERVER_NAMES).map(([type, label]) => (
                <MenuItem key={type} value={type}>
                  {label}
                </MenuItem>
              ))}
            </Field>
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
            {isTron ? (
              <Field
                label='Program'
                value={program}
                onChange={(event) => setProgram(event.target.value.trim())}
                error={verify && program === ''}
              />
            ) : (
              <Field
                label='Virtual host'
                value={virtualHost}
                onChange={(event) => setVirtualHost(event.target.value.trim())}
                error={verify && virtualHost === ''}
              />
            )}
          </Grid>
          <Grid size={6}>
            <Field
              label='Web server host'
              value={httpHost}
              placeholder={host}
              onChange={(event) => setHttpHost(event.target.value.trim())}
              helperText='For the images and snapshots'
            />
          </Grid>
          <Grid size={3}>
            <Field
              label='Web server port'
              value={httpPort}
              onChange={(event) => setHttpPort(event.target.value)}
              error={verify && httpPortNumber === null}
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
        <Button onClick={closer}>Cancel</Button>
        <Button variant='contained' onClick={handleOk}>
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
