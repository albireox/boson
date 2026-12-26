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
  Typography,
} from '@mui/material';
import { Plane, Square } from 'lucide-react';
import React from 'react';
import { StatusBadge } from 'renderer/components';
import {
  useFeedback,
  useIsCurrent,
  useIsMacroRunning,
  useKeyword,
  useKeywordListener,
  useKeywords,
  useStageStatus,
  useStore,
} from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import {
  getAutoPilotCountCommand,
  getAutoPilotHartmannCommand,
  getAutoPilotStartCommand,
  getAutoPilotStopCommand,
} from './commands';
import CountField from './CountField';
import { Field, Option } from './Fields';
import PauseResumeButton from './PauseResumeButton';
import Section from './Section';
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
  const [defaultPreload] = useStore<number>('hal.autoPilotPreload');
  // What the user typed, instead of the value in the preferences.
  const [typedPreload, setTypedPreload] = React.useState<string | null>(null);
  const preload = typedPreload ?? `${defaultPreload}`;
  const [hartmann, setHartmann] = React.useState(false);
  const [asksStop, setAsksStop] = React.useState(false);

  const isRunning = useIsMacroRunning(macro);
  const { failed, cancelled } = getStagesResult(useStageStatus(macro));
  const runningMacros = useKeyword('hal.running_macros');
  const known = runningMacros !== undefined;
  const current = useIsCurrent()(runningMacros);
  const message = useAutoPilotMessage(
    macro,
    known ? isRunning : undefined,
    failed
  );
  const { send } = useFeedback();

  useKeywordListener(['hal.auto_pilot_hartmann'], (keyword) =>
    setHartmann(Boolean(keyword.values[0]))
  );

  const modifyCount = (newCount: string) =>
    send(getAutoPilotCountCommand(newCount), { showFailure: true });

  const changeHartmann = (value: boolean) => {
    setHartmann(value);
    if (isRunning)
      void send(getAutoPilotHartmannCommand(macro, value), {
        showFailure: true,
      });
  };

  const toggle = () => {
    if (isRunning) setAsksStop(true);
    else {
      void send(getAutoPilotStartCommand(macro, { preload, count, hartmann }), {
        showFailure: true,
      });
    }
  };

  const stop = (immediately: boolean) => {
    setAsksStop(false);
    void send(getAutoPilotStopCommand(macro, immediately), {
      showFailure: true,
    });
  };

  return (
    <Section
      title='Auto pilot'
      running={isRunning && current}
      controls={
        <>
          {/* Another user may have started it with a different value. */}
          {!isRunning && (
            <Field
              label='Preload'
              unit='s'
              value={preload}
              onChange={setTypedPreload}
              width={122}
            />
          )}
          <CountField
            value={count}
            onChange={setCount}
            isRunning={isRunning}
            onModify={modifyCount}
          />
          <Option
            label='Hartmann'
            checked={hartmann}
            onChange={changeHartmann}
          />
          {failed ? (
            <StatusBadge text='Failed' color={current ? 'error' : undefined} />
          ) : cancelled ? (
            <StatusBadge
              text='Cancelled'
              color={current ? 'warning' : undefined}
            />
          ) : (
            isRunning && (
              <StatusBadge
                text='Running'
                color={current ? 'success' : undefined}
              />
            )
          )}
        </>
      }
      actions={
        <>
          {isRunning && <PauseResumeButton macro='auto' />}
          <Button
            variant={isRunning ? 'outlined' : 'contained'}
            color={isRunning ? 'error' : 'primary'}
            startIcon={isRunning ? <Square size={14} /> : <Plane size={15} />}
            onClick={toggle}
          >
            {isRunning ? 'Stop' : 'Start'}
          </Button>
        </>
      }
    >
      {message && (
        <Typography
          variant='body2'
          color={failed ? 'error' : 'textSecondary'}
          sx={{ maxHeight: 80, overflowY: 'auto', overflowWrap: 'anywhere' }}
        >
          {message}
        </Typography>
      )}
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
          <Button color='error' onClick={() => stop(true)}>
            Stop immediately
          </Button>
          <Button autoFocus variant='contained' onClick={() => stop(false)}>
            Finish current stage
          </Button>
        </DialogActions>
      </Dialog>
    </Section>
  );
}
