/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: ReleaseNotesDialog.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import React from 'react';
import { getReleaseNotes, type ReleaseNotes } from 'renderer/api';
import { WebLink } from 'renderer/components';
import { type NotesPart, parseNotes } from './releaseNotes';

function Part({ text, style, url }: NotesPart) {
  if (url) return <WebLink url={url}>{text}</WebLink>;
  if (style === 'strong') return <strong>{text}</strong>;
  if (style === 'emphasis') return <em>{text}</em>;
  if (style === 'code') {
    return (
      <Box
        component='code'
        sx={{ fontFamily: 'fontFamilyMono', fontSize: '0.9em' }}
      >
        {text}
      </Box>
    );
  }
  return text;
}

function Notes({ notes }: { notes: string }) {
  const blocks = React.useMemo(() => parseNotes(notes), [notes]);

  return blocks.map(({ kind, level, parts }, index) => {
    const content = parts.map((part, ii) => <Part key={ii} {...part} />);
    if (kind === 'heading') {
      return (
        <Typography
          key={index}
          variant='body2'
          component='h4'
          sx={{ mt: 1.5, mb: 0.5 }}
        >
          <strong>{content}</strong>
        </Typography>
      );
    }
    return (
      <Typography
        key={index}
        variant='body2'
        component='div'
        sx={{
          mb: 0.75,
          ...(kind === 'item' && {
            display: 'list-item',
            listStyleType: level === 0 ? 'disc' : 'circle',
            ml: 2.5 * (level + 1),
          }),
        }}
      >
        {content}
      </Typography>
    );
  });
}

/** The notes of each version. They are requested when it is shown. */
function Contents() {
  const [releases, setReleases] = React.useState<ReleaseNotes[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let isActive = true;
    getReleaseNotes().then(
      (value) => isActive && setReleases(value),
      (reason) => isActive && setError(String(reason))
    );
    return () => {
      isActive = false;
    };
  }, []);

  if (error !== null) {
    return (
      <Alert severity='error'>{`Could not get the changes: ${error}`}</Alert>
    );
  }
  if (releases === null) return <LinearProgress />;
  if (releases.length === 0) {
    return (
      <Typography variant='body2' color='textSecondary'>
        This version does not have a list of changes
      </Typography>
    );
  }
  return (
    <Stack spacing={3}>
      {releases.map(({ version, notes }) => (
        <Box key={version}>
          <Typography variant='h5' component='h3'>
            {version}
          </Typography>
          <Notes notes={notes} />
        </Box>
      ))}
    </Stack>
  );
}

interface ReleaseNotesDialogProps {
  open: boolean;
  onClose: () => void;
  onInstall: () => void;
}

/** What has changed between this version and the update. */
export default function ReleaseNotesDialog(props: ReleaseNotesDialogProps) {
  const { open, onClose, onInstall } = props;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth='sm'
      // The notice that boson is not connected would cover the buttons.
      sx={{ zIndex: (theme) => theme.zIndex.snackbar + 1 }}
    >
      <DialogTitle data-tauri-drag-region='deep'>What’s new</DialogTitle>
      <DialogContent dividers sx={{ WebkitUserSelect: 'text' }}>
        <Contents />
      </DialogContent>
      <DialogActions sx={{ pt: 2 }}>
        <Button onClick={onClose}>Close</Button>
        <Button variant='contained' onClick={onInstall}>
          Install
        </Button>
      </DialogActions>
    </Dialog>
  );
}
