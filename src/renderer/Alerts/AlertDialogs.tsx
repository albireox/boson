/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: AlertDialogs.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import React from 'react';
import { useFeedback } from 'renderer/hooks';
import {
  getAddRuleCommand,
  getDownInstrumentCommand,
  SEVERITIES,
} from './model';

const SEVERITY_LABELS: Record<string, string> = {
  critical: 'Critical',
  serious: 'Serious',
  warn: 'Warn',
  apogeediskwarn: 'APOGEE disk warn',
  info: 'Info',
};

interface DialogProps {
  open: boolean;
  onClose: () => void;
}

interface CommandDialogProps extends DialogProps {
  title: string;
  accept: string;
  /** Missing if the form is not complete. */
  command: string | null;
  onSent: () => void;
  children: React.ReactNode;
}

/** A form that sends a command. It only closes by itself if the command succeeds. */
function CommandDialog(props: CommandDialogProps) {
  const { open, onClose, title, accept, command, onSent, children } = props;
  const { send } = useFeedback();
  const [sending, setSending] = React.useState(false);

  const handleSubmit = async (event: React.SubmitEvent) => {
    event.preventDefault();
    if (command === null || sending) return;

    setSending(true);
    const succeeded = await send(command);
    setSending(false);
    if (succeeded) {
      onClose();
      onSent();
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='xs'>
      <form onSubmit={(event) => void handleSubmit(event)}>
        <DialogTitle data-tauri-drag-region='deep'>{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>{children}</Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            type='submit'
            variant='contained'
            disabled={command === null || sending}
          >
            {accept}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function AddRuleDialog({ open, onClose }: DialogProps) {
  const [actor, setActor] = React.useState('');
  const [keyword, setKeyword] = React.useState('');
  const [severity, setSeverity] = React.useState('critical');

  return (
    <CommandDialog
      open={open}
      onClose={onClose}
      title='New rule'
      accept='Add rule'
      command={
        actor.trim() && keyword.trim()
          ? getAddRuleCommand(actor, keyword, severity)
          : null
      }
      onSent={() => {
        setActor('');
        setKeyword('');
        setSeverity('critical');
      }}
    >
      <TextField
        label='Actor'
        value={actor}
        onChange={(event) => setActor(event.target.value)}
        autoFocus
      />
      <TextField
        label='Keyword'
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
      />
      <TextField
        select
        label='Severity'
        value={severity}
        onChange={(event) => setSeverity(event.target.value)}
      >
        {SEVERITIES.filter((value) => value !== 'ok').map((value) => (
          <MenuItem key={value} value={value}>
            {SEVERITY_LABELS[value]}
          </MenuItem>
        ))}
      </TextField>
    </CommandDialog>
  );
}

export function DownInstrumentDialog({
  open,
  onClose,
  instruments,
}: DialogProps & { instruments: string[] }) {
  const [instrument, setInstrument] = React.useState('');
  // The list can change while the dialog is open.
  const selected = instruments.includes(instrument) ? instrument : '';

  return (
    <CommandDialog
      open={open}
      onClose={onClose}
      title='Down instrument'
      accept='Mark down'
      command={selected ? getDownInstrumentCommand(selected) : null}
      onSent={() => setInstrument('')}
    >
      <TextField
        select
        label='Instrument'
        value={selected}
        onChange={(event) => setInstrument(event.target.value)}
      >
        {instruments.map((name) => (
          <MenuItem key={name} value={name}>
            {name}
          </MenuItem>
        ))}
      </TextField>
    </CommandDialog>
  );
}
