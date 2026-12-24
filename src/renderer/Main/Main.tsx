/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-05
 *  @Filename: main.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Alert, Box, Button, Snackbar } from '@mui/material';
import * as React from 'react';
import { connect, disconnect } from 'renderer/api';
import { useConnectionStatus } from '../hooks';
import Drawer from './Drawer';
import LoginDialog from './LoginDialog';
import MainStatus from './MainStatus';

type WarningSnackbarProps = {
  open: boolean;
  text: string;
  action: string;
  onAction: () => void;
};

function WarningSnackbar(props: WarningSnackbarProps) {
  const { open, text, action, onAction } = props;

  return (
    <Snackbar
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      open={open}
    >
      <Alert
        severity='warning'
        action={
          <Button color='inherit' size='small' onClick={onAction}>
            {action}
          </Button>
        }
      >
        {text}
      </Alert>
    </Snackbar>
  );
}

export default function Main() {
  const status = useConnectionStatus();
  const state = status?.state;

  const [showLogin, setShowLogin] = React.useState(false);

  React.useEffect(() => {
    // Ask for the user and password when they are missing or not valid. If the
    // dialog was opened by the user close it when the connection succeeds.
    if (state === 'loginRequired' || state === 'authenticationFailed') {
      setShowLogin(true);
    } else if (state === 'connected') {
      setShowLogin(false);
    }
  }, [state]);

  const handleConnect = () => connect().catch(console.error);
  const handleDisconnect = () => disconnect().catch(console.error);

  return (
    <>
      <Box sx={{ display: 'flex', height: '100%' }}>
        <Drawer />
        <Box
          sx={{ flexGrow: 1, height: '100%', overflow: 'auto', p: 3, pt: 5 }}
        >
          <MainStatus
            status={status}
            onLogin={() => setShowLogin(true)}
            onConnect={handleConnect}
            onDisconnect={handleDisconnect}
          />
        </Box>
      </Box>
      <LoginDialog
        open={showLogin}
        failure={
          status?.state === 'authenticationFailed' ? status.message : null
        }
        onClose={() => setShowLogin(false)}
      />
      <WarningSnackbar
        open={state === 'disconnected'}
        text='boson is disconnected'
        action='Reconnect'
        onAction={handleConnect}
      />
      <WarningSnackbar
        open={state === 'reconnecting'}
        text='boson is reconnecting'
        action='Cancel'
        onAction={handleDisconnect}
      />
      <WarningSnackbar
        open={!showLogin && state === 'authenticationFailed'}
        text='Authentication failed'
        action='Retry'
        onAction={() => setShowLogin(true)}
      />
    </>
  );
}
