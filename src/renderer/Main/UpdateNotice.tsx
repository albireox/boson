/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: UpdateNotice.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Alert, Button, Stack } from '@mui/material';
import React from 'react';
import { installUpdate, type UpdateStatus } from 'renderer/api';
import { useFeedback, useUpdateStatus } from 'renderer/hooks';
import ReleaseNotesDialog from './ReleaseNotesDialog';

function getText(status: UpdateStatus) {
  switch (status.state) {
    case 'idle':
      return null;
    case 'checking':
      return 'Checking for updates';
    case 'available':
      return `boson ${status.version} is available`;
    case 'installing':
      return status.progress === null || status.progress === 100
        ? `Installing boson ${status.version}`
        : `Downloading boson ${status.version} (${status.progress}%)`;
    case 'failed':
      return status.message;
  }
}

/**
 * Shows if there is an update of boson, with a button to install it. The result of a check
 * that the user asks for is also shown by the back-end, in a dialog.
 */
export default function UpdateNotice() {
  const status = useUpdateStatus();
  const { confirm, showError } = useFeedback();

  // The text and not the status, which is a new object each time that boson checks.
  const text = status && getText(status);
  const [closed, setClosed] = React.useState<string | null>(null);
  const [showNotes, setShowNotes] = React.useState(false);

  // Show it again if the user checks for updates again.
  if (closed !== null && status?.state === 'checking') setClosed(null);

  if (!status || text === null || text === closed) return null;

  const handleInstall = async (version: string) => {
    const accepted = await confirm({
      title: `Install boson ${version}?`,
      message:
        'boson will close and open again. If it is sending a sequence of commands, the rest will not be sent.',
      accept: 'Install',
    });
    if (accepted) installUpdate().catch(showError);
  };

  const handleInstallFromNotes = (version: string) => {
    setShowNotes(false);
    void handleInstall(version);
  };

  const isBusy = status.state === 'checking' || status.state === 'installing';

  return (
    <>
      <Alert
        severity={status.state === 'failed' ? 'error' : 'info'}
        onClose={isBusy ? undefined : () => setClosed(text)}
        action={
          status.state === 'available' ? (
            <Stack direction='row' spacing={1}>
              <Button size='small' onClick={() => setShowNotes(true)}>
                What’s new
              </Button>
              <Button size='small' onClick={() => setClosed(text)}>
                Later
              </Button>
              <Button
                size='small'
                onClick={() => handleInstall(status.version)}
              >
                Install
              </Button>
            </Stack>
          ) : undefined
        }
        sx={{ flexShrink: 0, mx: 3, mt: 2 }}
      >
        {text}
      </Alert>
      {status.state === 'available' && (
        <ReleaseNotesDialog
          open={showNotes}
          onClose={() => setShowNotes(false)}
          onInstall={() => handleInstallFromNotes(status.version)}
        />
      )}
    </>
  );
}
