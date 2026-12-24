/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-05
 *  @Filename: MainStatus.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Button,
  Card,
  CardActions,
  CardContent,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import { getVersion } from '@tauri-apps/api/app';
import * as React from 'react';
import type { ConnectionState, ConnectionStatus } from 'renderer/api';
import icon from '/icon.png';
import { formatElapsedTime } from './elapsed';

type StatusTextProps = { color?: string } & React.PropsWithChildren;

function StatusText({ color, children }: StatusTextProps) {
  return (
    <Typography
      sx={{
        color,
        fontFamily: 'monospace',
        fontSize: 16,
        fontWeight: 500,
        WebkitUserSelect: 'text',
      }}
    >
      {children}
    </Typography>
  );
}

function ElapsedTime({ since }: { since: number | null }) {
  const [now, setNow] = React.useState(Date.now);

  React.useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  return formatElapsedTime(since === null ? 0 : now - since);
}

const STATES: Record<
  ConnectionState,
  [string, 'success' | 'warning' | 'error']
> = {
  connected: ['Connected', 'success'],
  connecting: ['Connecting', 'warning'],
  reconnecting: ['Reconnecting', 'warning'],
  loginRequired: ['Login required', 'warning'],
  authenticationFailed: ['Authentication failed (check password)', 'error'],
  disconnected: ['Disconnected', 'error'],
};

interface MainStatusProps {
  status: ConnectionStatus | null;
  onLogin: () => void;
  onConnect: () => void;
  onDisconnect: () => void;
}

export default function MainStatus(props: MainStatusProps) {
  const { status, onLogin, onConnect, onDisconnect } = props;

  const { palette } = useTheme();
  const [version, setVersion] = React.useState('');

  React.useEffect(() => {
    getVersion().then(setVersion).catch(console.error);
  }, []);

  // When disconnected on request there is no information about the connection.
  const hasDetails = status !== null && status.host !== '';
  const isActive =
    status !== null &&
    ['connected', 'connecting', 'reconnecting'].includes(status.state);

  const [stateText, stateColor] = status
    ? [STATES[status.state][0], palette[STATES[status.state][1]][palette.mode]]
    : ['Unknown', palette.text.disabled];

  // The failed login is already explained by the state.
  const message =
    status?.state === 'authenticationFailed' ? null : status?.message;

  return (
    <Stack spacing={1} sx={{ alignItems: 'center' }}>
      <img width='30%' alt='' src={icon} draggable={false} />
      <Typography variant='h3'>
        boson {import.meta.env.PROD ? version : 'dev'}
      </Typography>
      <Card variant='outlined' sx={{ width: '100%' }}>
        <CardContent>
          <StatusText>
            Status: <span style={{ color: stateColor }}>{stateText}</span>
          </StatusText>
          <StatusText>User: {hasDetails ? status.user : 'N/A'}</StatusText>
          <StatusText>
            Observatory: {hasDetails ? status.observatory : 'N/A'}
          </StatusText>
          <StatusText>
            Host: {hasDetails ? `${status.host}:${status.port}` : 'N/A'}
          </StatusText>
          <StatusText>
            Elapsed: <ElapsedTime since={status?.connectedAt ?? null} />
          </StatusText>
          {message && (
            <StatusText color={palette.warning[palette.mode]}>
              {message}
            </StatusText>
          )}
        </CardContent>
        <CardActions sx={{ justifyContent: 'right' }}>
          <Button size='small' onClick={onLogin}>
            Login
          </Button>
          <Button size='small' onClick={isActive ? onDisconnect : onConnect}>
            {isActive ? 'Disconnect' : 'Connect'}
          </Button>
        </CardActions>
      </Card>
    </Stack>
  );
}
