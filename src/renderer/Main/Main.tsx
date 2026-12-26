/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-05
 *  @Filename: Main.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Alert, Badge, Box, Button, Snackbar, Tab, Tabs } from '@mui/material';
import * as React from 'react';
import { connect, disconnect, setChatTabSelected } from 'renderer/api';
import { ChatTab } from '../Chat';
import { useChatStatus, useConnectionStatus, useFeedback } from '../hooks';
import Drawer from './Drawer';
import LoginDialog from './LoginDialog';
import MainStatus from './MainStatus';
import UpdateNotice from './UpdateNotice';
import Users from './Users';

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
          <Button size='small' onClick={onAction}>
            {action}
          </Button>
        }
      >
        {text}
      </Alert>
    </Snackbar>
  );
}

type MainTab = 'connection' | 'users' | 'chat';

export default function Main() {
  const status = useConnectionStatus();
  const state = status?.state;

  // The message that the user has closed. Here, so that it is not shown again when changing
  // to other tab, or each time that boson fails to reconnect for the same reason.
  const message = status?.message ?? null;
  const [dismissed, setDismissed] = React.useState<string | null>(null);
  // There is no message while connecting, so show it if a new connection has the same one.
  if (dismissed !== null && message === null) setDismissed(null);

  const [showLogin, setShowLogin] = React.useState(false);
  const [tab, setTab] = React.useState<MainTab>('connection');

  const chat = useChatStatus();
  const isChatHere = !chat?.isWindowOpen;
  // Changes the tab, so that it stays there when the window of the chat is closed.
  if (tab === 'chat' && !isChatHere) setTab('connection');
  const isChatSelected = tab === 'chat' && isChatHere;
  const unread = isChatSelected ? 0 : (chat?.unread ?? 0);
  // Here, so that it is not lost when changing to other tab.
  const [draft, setDraft] = React.useState('');

  React.useEffect(() => {
    setChatTabSelected(isChatSelected).catch(console.error);
  }, [isChatSelected]);

  React.useEffect(() => {
    // Ask for the user and password when they are missing or not valid. If the
    // dialog was opened by the user close it when the connection succeeds. Also if the
    // server does not reply, since then the password is not the problem.
    if (state === 'loginRequired' || state === 'authenticationFailed') {
      setShowLogin(true);
    } else if (state === 'connected' || state === 'reconnecting') {
      setShowLogin(false);
    }
  }, [state]);

  // These states show a notice over the bottom of the window.
  const hasNotice =
    state === 'disconnected' ||
    state === 'reconnecting' ||
    (!showLogin && state === 'authenticationFailed');

  const { showError } = useFeedback();
  const handleConnect = () => connect().catch(showError);
  const handleDisconnect = () => disconnect().catch(console.error);

  return (
    <>
      <Box sx={{ display: 'flex', height: '100%' }}>
        <Drawer />
        <Box
          sx={{
            flexGrow: 1,
            minWidth: 0,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Tabs
            centered
            // Between the tabs and the sides.
            data-tauri-drag-region='deep'
            value={tab}
            onChange={(_, value) => setTab(value)}
            sx={{ flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab value='connection' label='Connection' />
            <Tab value='users' label='Users' />
            {isChatHere && (
              <Tab
                value='chat'
                label='Chat'
                iconPosition='end'
                icon={
                  unread > 0 ? (
                    <Badge
                      badgeContent={unread}
                      color='primary'
                      // Next to the text, instead of over it.
                      sx={{
                        '& .MuiBadge-badge': {
                          position: 'static',
                          transform: 'none',
                        },
                      }}
                      aria-label={`${unread} unread`}
                    />
                  ) : undefined
                }
              />
            )}
          </Tabs>
          <UpdateNotice />
          <Box
            role='tabpanel'
            sx={{
              flexGrow: 1,
              minHeight: 0,
              overflow: 'auto',
              // The icon is hidden if there is not enough height for it.
              containerType: 'size',
              ...(isChatSelected && {
                display: 'flex',
                flexDirection: 'column',
              }),
              p: isChatSelected ? 0 : 3,
              // Leave space to scroll the buttons above the notice.
              pb: hasNotice ? 10 : isChatSelected ? 0 : 3,
            }}
          >
            {isChatSelected ? (
              <ChatTab value={draft} onChange={setDraft} />
            ) : tab === 'connection' ? (
              <MainStatus
                status={status}
                showMessage={message !== dismissed}
                onDismissMessage={() => setDismissed(message)}
                onLogin={() => setShowLogin(true)}
                onConnect={handleConnect}
                onDisconnect={handleDisconnect}
              />
            ) : (
              <Users status={status} />
            )}
          </Box>
        </Box>
      </Box>
      <LoginDialog
        open={showLogin}
        connecting={state === 'connecting'}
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
