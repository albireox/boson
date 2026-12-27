/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-05
 *  @Filename: MainStatus.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
  alpha,
  Box,
  Button,
  Card,
  Stack,
  Typography,
} from '@mui/material';
import { getVersion } from '@tauri-apps/api/app';
import { Unplug } from 'lucide-react';
import * as React from 'react';
import type { ConnectionState, ConnectionStatus } from 'renderer/api';
import {
  HeaderIconButton,
  Panel,
  StatusBadge,
  type StatusColor,
} from 'renderer/components';
import { useProfiles, useServerChanges } from 'renderer/hooks';
import icon from '/icon.png';
import { formatElapsedTime } from './elapsed';
import Overview from './Overview';
import ProfileSelect from './ProfileSelect';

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
  const { current, connectWith } = useProfiles();
  if (!canChange) return current || '-';
  return <ProfileSelect onSelect={(name) => void connectWith(name)} />;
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
  /** Whether to show the message of the status. */
  showMessage: boolean;
  onDismissMessage: () => void;
  onLogin: () => void;
  onConnect: () => void;
  onDisconnect: () => void;
}

export default function MainStatus(props: MainStatusProps) {
  const { status, showMessage, onDismissMessage } = props;
  const { onLogin, onConnect, onDisconnect } = props;

  const server = useServerChanges();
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
  const versionText = import.meta.env.PROD ? version : 'dev';

  const message = status?.message && showMessage && (
    <Alert
      severity='warning'
      onClose={onDismissMessage}
      sx={{
        // The same tint as the badges.
        bgcolor: (theme) => alpha(theme.palette.warning.main, 0.12),
        overflowWrap: 'anywhere',
        '& .MuiAlert-message': { WebkitUserSelect: 'text' },
      }}
    >
      {status.message}
    </Alert>
  );

  if (status?.state === 'connected') {
    return (
      <Stack spacing={1.5}>
        <Panel
          title='Connection'
          note={<StatusBadge text={stateText} color={stateColor} />}
          actions={
            <HeaderIconButton
              Icon={Unplug}
              label='Disconnect'
              onClick={onDisconnect}
            />
          }
        >
          {/* The columns share the free space, also at the right of the last one. */}
          <Box
            component='dl'
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, auto)',
              columnGap: 2,
              rowGap: 1,
              m: 0,
            }}
          >
            {[
              ['Profile', <Profile key='profile' canChange={false} />],
              ['User', status.user],
              ['Observatory', status.observatory],
              ['Host', `${status.host}:${status.port}`],
              ['Version', versionText],
              [
                'Elapsed',
                status.connectedAt !== null ? (
                  <ElapsedTime key='elapsed' since={status.connectedAt} />
                ) : (
                  '-'
                ),
              ],
            ].map(([label, value]) => (
              <Stack
                key={label as string}
                direction='row'
                spacing={1}
                sx={{ alignItems: 'baseline' }}
              >
                <Detail label={label as string}>{value}</Detail>
              </Stack>
            ))}
          </Box>
          {message && <Box sx={{ pt: 1.5 }}>{message}</Box>}
        </Panel>
        {/* The alerts of other server are not valid. */}
        <Overview key={server} />
      </Stack>
    );
  }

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
          {versionText}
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
            <Profile canChange={status !== null} />
          </Detail>
          <Detail label='User'>{hasDetails ? status.user : '-'}</Detail>
          <Detail label='Observatory'>
            {hasDetails ? status.observatory : '-'}
          </Detail>
          <Detail label='Host'>
            {hasDetails ? `${status.host}:${status.port}` : '-'}
          </Detail>
        </Box>
        {message && <Box sx={{ mx: 2.5, mb: 2.5 }}>{message}</Box>}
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
