/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-05
 *  @Filename: MainStatus.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  Card,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { getVersion } from '@tauri-apps/api/app';
import * as React from 'react';
import type { ConnectionState, ConnectionStatus } from 'renderer/api';
import { StatusBadge, type StatusColor } from 'renderer/components';
import { useProfiles } from 'renderer/hooks';
import icon from '/icon.png';
import { formatElapsedTime } from './elapsed';

type DetailProps = { label: string } & React.PropsWithChildren;

/** One of the rows with the details of the connection. */
function Detail({ label, children }: DetailProps) {
  return (
    <>
      <Typography
        component='dt'
        variant='overline'
        sx={{ color: 'text.secondary' }}
      >
        {label}
      </Typography>
      <Typography
        component='dd'
        variant='body2'
        sx={{
          m: 0,
          fontFamily: 'fontFamilyMono',
          fontSize: 13,
          overflowWrap: 'anywhere',
          WebkitUserSelect: 'text',
        }}
      >
        {children}
      </Typography>
    </>
  );
}

function ElapsedTime({ since }: { since: number }) {
  const [now, setNow] = React.useState(Date.now);

  React.useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  return formatElapsedTime(now - since);
}

/**
 * The profile of the connection. It can only be changed while boson is not connected, so
 * that a connection in use is not closed by mistake.
 */
function Profile({ canChange }: { canChange: boolean }) {
  const { profiles, current, connectWith } = useProfiles();
  if (!canChange) return current || '-';

  return (
    <TextField
      select
      fullWidth
      size='small'
      // The profile may have been deleted.
      value={current in profiles ? current : ''}
      onChange={(event) => connectWith(event.target.value)}
      slotProps={{ select: { 'aria-label': 'Profile' } }}
    >
      {Object.entries(profiles).map(([name, { observatory }]) => (
        <MenuItem key={name} value={name}>
          {name.includes(observatory) ? name : `${name} (${observatory})`}
        </MenuItem>
      ))}
    </TextField>
  );
}

const STATES: Record<ConnectionState, [string, StatusColor]> = {
  connected: ['Connected', 'success'],
  connecting: ['Connecting', 'warning'],
  reconnecting: ['Reconnecting', 'warning'],
  loginRequired: ['Login required', 'warning'],
  authenticationFailed: ['Authentication failed', 'error'],
  disconnected: ['Disconnected', 'error'],
};

/** Height of the contents with the icon. With less space only the name is shown. */
const MIN_HEIGHT_ICON = 430;

interface MainStatusProps {
  status: ConnectionStatus | null;
  onLogin: () => void;
  onConnect: () => void;
  onDisconnect: () => void;
}

export default function MainStatus(props: MainStatusProps) {
  const { status, onLogin, onConnect, onDisconnect } = props;

  const [version, setVersion] = React.useState('');

  React.useEffect(() => {
    getVersion().then(setVersion).catch(console.error);
  }, []);

  // When disconnected on request there is no information about the connection.
  const hasDetails = status !== null && status.host !== '';
  const isActive =
    status !== null &&
    ['connected', 'connecting', 'reconnecting'].includes(status.state);

  const [stateText, stateColor] = status ? STATES[status.state] : ['Unknown'];

  return (
    <Stack spacing={2} sx={{ alignItems: 'center' }}>
      <Stack sx={{ alignItems: 'center' }}>
        <Box
          component='img'
          width={96}
          alt=''
          src={icon}
          draggable={false}
          sx={{
            [`@container (max-height: ${MIN_HEIGHT_ICON}px)`]: {
              display: 'none',
            },
          }}
        />
        <Typography variant='h1' sx={{ mt: 1 }}>
          boson
        </Typography>
        <Typography variant='caption' sx={{ color: 'text.secondary' }}>
          {import.meta.env.PROD ? version : 'dev'}
        </Typography>
      </Stack>
      <Card
        sx={{
          width: '100%',
          maxWidth: 480,
          flexShrink: 0,
          borderRadius: 1.5,
          containerType: 'inline-size',
        }}
      >
        <Box
          component='dl'
          sx={{
            display: 'grid',
            gridTemplateColumns: 'auto 1fr',
            alignItems: 'center',
            columnGap: 3,
            rowGap: 1.25,
            m: 0,
            p: 2.5,
            // The labels go above the values if there is no space.
            '@container (max-width: 280px)': {
              gridTemplateColumns: 'minmax(0, 1fr)',
              rowGap: 0.5,
            },
          }}
        >
          <Detail label='Status'>
            <StatusBadge text={stateText} color={stateColor} />
          </Detail>
          <Detail label='Profile'>
            <Profile
              canChange={status !== null && status.state !== 'connected'}
            />
          </Detail>
          <Detail label='User'>{hasDetails ? status.user : '-'}</Detail>
          <Detail label='Observatory'>
            {hasDetails ? status.observatory : '-'}
          </Detail>
          <Detail label='Host'>
            {hasDetails ? `${status.host}:${status.port}` : '-'}
          </Detail>
          <Detail label='Elapsed'>
            {status?.state === 'connected' && status.connectedAt !== null ? (
              <ElapsedTime since={status.connectedAt} />
            ) : (
              '-'
            )}
          </Detail>
          {status?.message && (
            <Typography
              variant='body2'
              sx={{
                gridColumn: '1 / -1',
                color: 'warning.main',
                WebkitUserSelect: 'text',
              }}
            >
              {status.message}
            </Typography>
          )}
        </Box>
        <Stack
          direction='row'
          spacing={1}
          useFlexGap
          sx={{
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
            px: 2.5,
            py: 1.5,
            borderTop: 1,
            borderColor: 'divider',
          }}
        >
          {/* A new login replaces the connection, so disconnect first. */}
          {!isActive && <Button onClick={onLogin}>Login</Button>}
          <Button
            variant={isActive ? 'outlined' : 'contained'}
            onClick={isActive ? onDisconnect : onConnect}
          >
            {isActive ? 'Disconnect' : 'Connect'}
          </Button>
        </Stack>
      </Card>
    </Stack>
  );
}
