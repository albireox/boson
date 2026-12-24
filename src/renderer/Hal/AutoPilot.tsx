/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: AutoPilot.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Paper,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import { Plane } from 'lucide-react';
import React from 'react';
import { StatusBadge } from 'renderer/components';
import {
  useFeedback,
  useIsMacroRunning,
  useKeyword,
  useKeywordListener,
  useKeywords,
  useStageStatus,
} from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import {
  getAutoPilotCountCommand,
  getAutoPilotHartmannCommand,
  getAutoPilotStartCommand,
  getAutoPilotStopCommand,
} from './commands';
import CountNotice from './CountNotice';
import { Field, Option } from './Fields';
import PauseResumeButton from './PauseResumeButton';
import { getStagesResult } from './stages';

/**
 * The message to show: the last one of the auto-pilot, unless afterwards it has started
 * (which clears it) or failed (which shows the error).
 */
function useAutoPilotMessage(
  macro: string,
  isRunning: boolean | undefined,
  failed: boolean
) {
  const keywords = useKeywords([
    'hal.auto_mode_message',
    'hal.auto_pilot_message',
    'hal.error',
  ]);
  const message =
    keywords[
      macro === 'auto' ? 'hal.auto_mode_message' : 'hal.auto_pilot_message'
    ];
  const id = message?.id ?? 0;

  const [state, setState] = React.useState({
    isRunning,
    failed,
    override: null as { id: number; text: string } | null,
  });
  if (state.isRunning !== isRunning || state.failed !== failed) {
    let { override } = state;
    if (failed && !state.failed && keywords['hal.error']) {
      override = { id, text: getString(keywords['hal.error']) ?? '' };
    }
    // Not if it was already running when the window opened.
    if (isRunning && state.isRunning === false) override = { id, text: '' };
    setState({ isRunning, failed, override });
  }

  return state.override?.id === id
    ? state.override.text
    : (getString(message) ?? '');
}

export default function AutoPilot({ macro }: { macro: string }) {
  const [count, setCount] = React.useState('1');
  const [preload, setPreload] = React.useState('300');
  const [hartmann, setHartmann] = React.useState(false);
  const [asksStop, setAsksStop] = React.useState(false);
  const [newCount, setNewCount] = React.useState<string | null>(null);

  const isRunning = useIsMacroRunning(macro);
  const { failed, cancelled } = getStagesResult(useStageStatus(macro));
  const known = useKeyword('hal.running_macros') !== undefined;
  const message = useAutoPilotMessage(
    macro,
    known ? isRunning : undefined,
    failed
  );
  const { send } = useFeedback();

  useKeywordListener(['hal.auto_pilot_hartmann'], (keyword) =>
    setHartmann(Boolean(keyword.values[0]))
  );

  const changeCount = (value: string) => {
    setCount(value);
    if (!isRunning) return;
    void send(getAutoPilotCountCommand(value)).then((succeeded) => {
      if (succeeded) setNewCount(value);
    });
  };

  const changeHartmann = (value: boolean) => {
    setHartmann(value);
    if (isRunning) void send(getAutoPilotHartmannCommand(macro, value));
  };

  const toggle = () => {
    if (isRunning) setAsksStop(true);
    else {
      void send(getAutoPilotStartCommand(macro, { preload, count, hartmann }));
    }
  };

  const stop = (immediately: boolean) => {
    setAsksStop(false);
    void send(getAutoPilotStopCommand(macro, immediately));
  };

  return (
    <Paper
      component='section'
      aria-label='Auto pilot'
      variant='outlined'
      sx={{ flexShrink: 0, px: 2, py: 1.5 }}
    >
      <Stack spacing={1.25}>
        <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
          <Plane size={17} strokeWidth={1.75} />
          <Typography variant='h6'>Auto pilot</Typography>
          {failed ? (
            <StatusBadge text='Failed' color='error' />
          ) : cancelled ? (
            <StatusBadge text='Cancelled' color='warning' />
          ) : (
            isRunning && <StatusBadge text='Running' color='success' />
          )}
          <Stack
            direction='row'
            spacing={1}
            sx={{ flexGrow: 1, justifyContent: 'flex-end' }}
          >
            {isRunning && <PauseResumeButton macro='auto' />}
          </Stack>
          <Switch
            checked={isRunning}
            onChange={toggle}
            slotProps={{ input: { 'aria-label': 'Run the auto pilot' } }}
          />
        </Stack>
        <Stack
          direction='row'
          useFlexGap
          spacing={1.5}
          sx={{ flexWrap: 'wrap', alignItems: 'flex-end' }}
        >
          <Field
            label='Preload (s)'
            value={preload}
            onChange={setPreload}
            disabled={isRunning}
            width={100}
          />
          <Field
            label='Count'
            type='number'
            value={count}
            onChange={changeCount}
            width={70}
          />
          <Option
            label='Hartmann'
            checked={hartmann}
            onChange={changeHartmann}
          />
        </Stack>
        {message && (
          <Typography
            variant='body2'
            color={failed ? 'error.main' : 'text.secondary'}
            sx={{ maxHeight: 80, overflowY: 'auto', overflowWrap: 'anywhere' }}
          >
            {message}
          </Typography>
        )}
      </Stack>
      <CountNotice count={newCount} onClose={() => setNewCount(null)} />
      <Dialog open={asksStop} onClose={() => setAsksStop(false)}>
        <DialogTitle data-tauri-drag-region='deep'>
          Stop auto-pilot?
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            Select how you want to stop the auto-pilot.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAsksStop(false)}>Cancel</Button>
          <Button onClick={() => stop(true)}>Stop immediately</Button>
          <Button autoFocus variant='contained' onClick={() => stop(false)}>
            Finish current stage
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
