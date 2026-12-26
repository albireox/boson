/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-14
 *  @Filename: ConnectionPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
  Box,
  Button,
  Grid,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Plus, RefreshCw } from 'lucide-react';
import React from 'react';
import {
  type ConnectionSettings,
  connect,
  type ServerType,
  setPassword,
} from 'renderer/api';
import { SegmentedControl } from 'renderer/components';
import { useProfiles, useStore } from 'renderer/hooks';
import BooleanOption from '../components/BooleanOption';
import ConnectionProfileCard from '../components/ConnectionProfileCard';
import EditProfileDialog from '../components/EditProfileDialog';
import Pane from '../components/Pane';
import { getNewPort, SERVER_NAMES } from 'renderer/profile';
import { Section, SettingList, SettingRow } from '../components/Section';
import TextInput, { PortInput } from '../components/TextInput';

const OBSERVATORIES = { APO: 'APO', LCO: 'LCO' };

function Server() {
  const [observatory, setObservatory] = useStore<string>(
    'connection.observatory'
  );
  const [serverType, setServerType] = useStore<ServerType>(
    'connection.serverType'
  );
  const [port, setPort] = useStore<number>('connection.port');

  const handleServerType = (newType: string) => {
    setPort(getNewPort(port, serverType, newType as ServerType));
    setServerType(newType as ServerType);
  };

  return (
    <SettingList>
      <SettingRow title='Observatory'>
        <SegmentedControl
          label='Observatory'
          options={OBSERVATORIES}
          value={observatory}
          onChange={setObservatory}
        />
      </SettingRow>
      <SettingRow title='Server'>
        <SegmentedControl
          label='Server'
          options={SERVER_NAMES}
          value={serverType}
          onChange={handleServerType}
        />
      </SettingRow>
    </SettingList>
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
    <Section title='Current connection'>
      <Stack spacing={2}>
        <Server />
        <Grid container spacing={2}>
          <Grid size={6}>
            <TextInput label='User' param='connection.user' />
          </Grid>
          <Grid size={6}>
            <TextField
              fullWidth
              label='Password'
              type='password'
              placeholder='Unchanged'
              value={password}
              onChange={(event) => setNewPassword(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void reconnect();
              }}
            />
          </Grid>
          <Grid size={6}>
            <TextInput label='Host' param='connection.host' />
          </Grid>
          <Grid size={3}>
            <PortInput label='Port' param='connection.port' />
          </Grid>
          <Grid size={3}>
            {connection.serverType === 'tron' ? (
              <TextInput label='Program' param='connection.program' />
            ) : (
              <TextInput label='Virtual host' param='connection.virtualHost' />
            )}
          </Grid>
          <Grid size={6}>
            <TextInput label='Web server host' param='connection.httpHost' />
          </Grid>
          <Grid size={3}>
            <PortInput label='Web server port' param='connection.httpPort' />
          </Grid>
        </Grid>
        {error && <Alert severity='error'>{error}</Alert>}
        <Stack
          direction='row'
          sx={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Typography variant='body2' sx={{ color: 'text.secondary' }}>
            Changes are applied after reconnecting.
          </Typography>
          <Button
            variant='contained'
            startIcon={<RefreshCw size={14} />}
            onClick={() => void reconnect()}
          >
            Reconnect
          </Button>
        </Stack>
      </Stack>
    </Section>
  );
}

function ConnectionProfiles() {
  const { profiles } = useProfiles();
  const [openNewProfile, setOpenNewProfile] = React.useState<boolean>(false);

  return (
    <Section
      title='Profiles'
      action={
        <Button
          size='small'
          startIcon={<Plus size={14} />}
          onClick={() => setOpenNewProfile(true)}
        >
          New profile
        </Button>
      }
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
          gap: 1.5,
        }}
      >
        {Object.entries(profiles).map(([name, profile]) => (
          <ConnectionProfileCard key={name} profile={profile} name={name} />
        ))}
      </Box>
      <EditProfileDialog
        open={openNewProfile}
        closer={() => setOpenNewProfile(false)}
      />
    </Section>
  );
}

function Tunnels() {
  return (
    <Section title='Tunnels'>
      <SettingList>
        <BooleanOption
          title='Try the tunnel to the other observatory'
          description='If the current connection is a tunnel and boson cannot connect with it, uses a profile with a tunnel to the other observatory, if that one works.'
          param='tunnels.tryOther'
        />
      </SettingList>
    </Section>
  );
}

export default function ConnectionPane() {
  return (
    <Pane title='Connection'>
      <ConnectionDetails />
      <ConnectionProfiles />
      <Tunnels />
    </Pane>
  );
}
