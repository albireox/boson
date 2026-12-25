/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: LoginDialog.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
} from '@mui/material';
import React from 'react';
import { type ConnectionSettings, connect, setPassword } from 'renderer/api';
import { useProfiles, useStore } from 'renderer/hooks';
import ProfileSelect from './ProfileSelect';

interface LoginDialogProps {
  open: boolean;
  /** Why the last login was rejected. */
  failure: string | null;
  /** It is trying to connect, for example with the saved password of a profile. */
  connecting: boolean;
  onClose: () => void;
}

interface CredentialsProps {
  failure: string | null;
  /** It is still trying to connect, so it is not known if a password is needed. */
  isBusy: boolean;
  onClose: () => void;
}

/** The user and password. */
function Credentials({ failure, isBusy, onClose }: CredentialsProps) {
  const [connection] = useStore<ConnectionSettings>('connection');
  const [, setStoredUser] = useStore<string>('connection.user');

  const [user, setUser] = React.useState(connection.user);
  const [password, setNewPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  // Also after trying a saved password, since the inputs are disabled in the meantime.
  const userRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);
  const hasUser = connection.user !== '';
  React.useEffect(() => {
    if (!isBusy) (hasUser ? passwordRef : userRef).current?.focus();
  }, [isBusy, hasUser]);

  const login = async () => {
    try {
      await setPassword({ ...connection, user }, password);
      setStoredUser(user);
      await connect();
      onClose();
    } catch (reason) {
      setError(String(reason));
    }
  };

  const handleSubmit = (event: React.SubmitEvent) => {
    event.preventDefault();
    void login();
  };

  return (
    <form onSubmit={handleSubmit}>
      <DialogContent sx={{ pt: 0 }}>
        <DialogContentText variant='body2' sx={{ mb: 2 }}>
          Connect to {connection.host}:{connection.port} (
          {connection.observatory})
          {connection.serverType === 'tron' &&
            ` with the program ${connection.program}`}
        </DialogContentText>
        <TextField
          inputRef={userRef}
          disabled={isBusy}
          required
          label='User'
          fullWidth
          sx={{ mb: 2 }}
          value={user}
          onChange={(event) => setUser(event.target.value.trim())}
          slotProps={{
            htmlInput: { autoCapitalize: 'off' },
          }}
        />
        <TextField
          inputRef={passwordRef}
          disabled={isBusy}
          required
          label='Password'
          type='password'
          fullWidth
          value={password}
          onChange={(event) => setNewPassword(event.target.value)}
        />
        {/* While it is busy the failure is that of the previous login. */}
        {!isBusy && (error || failure) && (
          <Alert severity='error' sx={{ mt: 2 }}>
            {error ?? failure}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button type='submit' variant='contained' loading={isBusy}>
          Connect
        </Button>
      </DialogActions>
    </form>
  );
}

type LoginFormProps = Omit<LoginDialogProps, 'open'>;

/** The profile, which is tried with its saved password first, and the credentials. */
function LoginForm({ failure, connecting, onClose }: LoginFormProps) {
  const { current, connectWith } = useProfiles();
  // Reading the password can take some time, if the system asks for permission.
  const [isSelecting, setIsSelecting] = React.useState(false);

  const handleSelect = async (name: string) => {
    setIsSelecting(true);
    await connectWith(name);
    setIsSelecting(false);
  };

  return (
    <>
      <DialogTitle data-tauri-drag-region='deep'>Login</DialogTitle>
      <Box sx={{ px: 3, pb: 2 }}>
        <ProfileSelect
          label='Profile'
          disabled={isSelecting}
          onSelect={(name) => void handleSelect(name)}
        />
      </Box>
      <Credentials
        // Forget what was written for the previous profile.
        key={current}
        failure={failure}
        isBusy={isSelecting || connecting}
        onClose={onClose}
      />
    </>
  );
}

export default function LoginDialog({ open, ...rest }: LoginDialogProps) {
  return (
    <Dialog open={open} onClose={rest.onClose} fullWidth maxWidth='xs'>
      {/* Unmounted when closed, so it forgets the password. */}
      <LoginForm {...rest} />
    </Dialog>
  );
}
