/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-23
 *  @Filename: LoginDialog.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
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
import { useStore } from 'renderer/hooks';

interface LoginDialogProps {
  open: boolean;
  /** Why the last login was rejected. */
  failure: string | null;
  onClose: () => void;
}

function LoginForm({ failure, onClose }: Omit<LoginDialogProps, 'open'>) {
  const [connection] = useStore<ConnectionSettings>('connection');
  const [, setStoredUser] = useStore<string>('connection.user');

  const [user, setUser] = React.useState(connection.user);
  const [password, setNewPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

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
      <DialogTitle data-tauri-drag-region='deep'>Login</DialogTitle>
      <DialogContent>
        <DialogContentText variant='body2' sx={{ mb: 2 }}>
          Connect to {connection.host}:{connection.port} (
          {connection.observatory})
          {connection.serverType === 'tron' &&
            ` with the program ${connection.program}`}
        </DialogContentText>
        <TextField
          autoFocus={connection.user === ''}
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
          autoFocus={connection.user !== ''}
          required
          label='Password'
          type='password'
          fullWidth
          value={password}
          onChange={(event) => setNewPassword(event.target.value)}
        />
        {(error || failure) && (
          <Alert severity='error' sx={{ mt: 2 }}>
            {error ?? failure}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button type='submit' variant='contained'>
          Connect
        </Button>
      </DialogActions>
    </form>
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
