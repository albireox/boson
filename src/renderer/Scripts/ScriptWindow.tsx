import { Alert, Box, Button, CssBaseline, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { BosonHeader } from 'renderer/Components';
import type useScriptRun from './useScriptRun';

interface Props {
  title: string;
  runner: ReturnType<typeof useScriptRun>;
  start: () => void;
  startDisabled?: boolean;
  resumeDisabled?: boolean;
  children: ReactNode;
}

export default function ScriptWindow({
  title,
  runner,
  start,
  startDisabled,
  resumeDisabled,
  children,
}: Props) {
  const { connected, simulation, state, message, error, togglePause, cancel } = runner;
  const ready = simulation || connected;
  const active = state !== 'idle';

  return (
    <Stack component='main' height='100vh'>
      <CssBaseline />
      <BosonHeader>
        <Typography variant='subtitle1' fontWeight={600}>{title}</Typography>
      </BosonHeader>
      <Stack spacing={2} sx={{ flex: 1, minHeight: 0, p: 2, overflow: 'auto' }}>
        {children}
      </Stack>
      <Stack component='footer' spacing={1} sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
        <Stack direction='row' spacing={1}>
          <Button variant='contained' onClick={start} disabled={active || !ready || startDisabled}>
            {simulation ? 'Start simulation' : 'Start'}
          </Button>
          <Button variant='outlined' onClick={togglePause} disabled={
            !active || state === 'cancelling' || (state === 'paused' && resumeDisabled)
          }>
            {state === 'paused' ? 'Resume' : 'Pause'}
          </Button>
          <Button onClick={cancel} disabled={!active || state === 'cancelling'}>
            Cancel
          </Button>
        </Stack>
        <Box role='status' aria-live='polite'>
          {error ? <Alert severity='error'>{message}</Alert> : (
            <Typography variant='body2' sx={{ overflowWrap: 'anywhere' }}>
              {state === 'paused' ? 'Paused · ' : ''}
              {!ready && message === 'Ready' ? 'Connect to the hub to run scripts.' : message}
            </Typography>
          )}
        </Box>
      </Stack>
    </Stack>
  );
}
