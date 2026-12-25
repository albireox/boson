/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: LoopCommands.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  OutlinedInput,
  Stack,
  Typography,
} from '@mui/material';
import React from 'react';
import { sendCommand } from 'renderer/api';
import { BosonHeader, Panel, WindowTitle } from 'renderer/components';
import { useConnectionStatus } from 'renderer/hooks';
import CommandLines from './CommandLines';
import LoopLog from './LoopLog';
import LoopRunner, { type LoopState } from './LoopRunner';
import parseLoop, { type LoopError, parseCycles } from './parseLoop';
import { type LoopSettings, parseSettings } from './settings';

const MAX_CYCLES = 1000;

const STORAGE_KEY = 'loop-commands';

const EDITOR_HEIGHT = 160;

const PLACEHOLDER = `# One command on each line, for example:
hal status
wait 5`;

function getMessage(
  loop: LoopState,
  errors: readonly LoopError[],
  hasCycles: boolean
): { text: string; color?: string } {
  if (loop.state === 'stopping') {
    return { text: 'Waiting for the last command', color: 'warning.main' };
  }
  if (loop.state === 'running') {
    return { text: `Cycle ${loop.cycle} of ${loop.cycles}` };
  }
  if (errors.length > 0) {
    const [{ line, message }] = errors;
    return { text: `Line ${line + 1}: ${message}`, color: 'error.main' };
  }
  if (!hasCycles) {
    return {
      text: `The number of cycles must be from 1 to ${MAX_CYCLES}`,
      color: 'error.main',
    };
  }
  if (!loop.outcome) return { text: '' };
  return {
    text: loop.outcome.text,
    color: loop.outcome.succeeded ? 'success.main' : 'warning.main',
  };
}

/** Sends a list of commands several times. It stops if the window is closed. */
export default function LoopCommands() {
  const [settings, setSettings] = React.useState(() =>
    parseSettings(localStorage.getItem(STORAGE_KEY))
  );
  const change = (changes: Partial<LoopSettings>) => {
    const newSettings = { ...settings, ...changes };
    setSettings(newSettings);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newSettings));
  };

  const [runner] = React.useState(() => new LoopRunner(sendCommand));
  const loop = React.useSyncExternalStore(runner.subscribe, runner.getState);
  const isIdle = loop.state === 'idle';

  const status = useConnectionStatus();
  const connectedAt = status?.state === 'connected' ? status.connectedAt : null;
  // Never continue in other connection, since it may be with a different server.
  React.useEffect(
    () => () => {
      if (connectedAt !== null) runner.stop('the connection was lost');
    },
    [connectedAt, runner]
  );

  const { steps, errors } = parseLoop(settings.text);
  const cycles = parseCycles(settings.cycles, MAX_CYCLES);
  const canStart =
    connectedAt !== null && steps.length > 0 && errors.length === 0;
  const message = getMessage(loop, errors, cycles !== undefined);

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Loop commands</WindowTitle>
        {isIdle ? (
          <Button
            variant='contained'
            disabled={!canStart || cycles === undefined}
            onClick={() => {
              if (cycles === undefined) return;
              const { stopOnFailure } = settings;
              void runner.start(steps, { cycles, stopOnFailure });
            }}
          >
            Start
          </Button>
        ) : (
          <Button
            variant='contained'
            color='error'
            onClick={() => runner.stop('by the user')}
          >
            {loop.state === 'running' ? 'Stop' : 'Do not wait'}
          </Button>
        )}
      </BosonHeader>
      <Stack spacing={1.5} sx={{ flexGrow: 1, minHeight: 0, px: 2, py: 1.5 }}>
        <Panel
          title='Commands'
          note={
            <Box component='span' role='status' sx={{ color: message.color }}>
              {message.text}
            </Box>
          }
        >
          <Stack spacing={1}>
            <Box sx={{ height: EDITOR_HEIGHT }}>
              {isIdle ? (
                <OutlinedInput
                  fullWidth
                  inputComponent='textarea'
                  value={settings.text}
                  placeholder={PLACEHOLDER}
                  onChange={(event) => change({ text: event.target.value })}
                  inputProps={{
                    'aria-label': 'Commands',
                    spellCheck: false,
                    autoCapitalize: 'off',
                    autoCorrect: 'off',
                  }}
                  sx={(theme) => ({
                    height: '100%',
                    '& textarea': {
                      boxSizing: 'border-box',
                      height: '100%',
                      px: 1.5,
                      py: 1,
                      resize: 'none',
                      fontFamily: theme.typography.fontFamilyMono,
                      fontSize: 12.5,
                      lineHeight: '20px',
                    },
                  })}
                />
              ) : (
                <CommandLines text={settings.text} current={loop.line} />
              )}
            </Box>
            <Stack
              direction='row'
              spacing={1.5}
              sx={{ alignItems: 'center', minHeight: 32 }}
            >
              <Typography variant='body2' component='label' htmlFor='cycles'>
                Cycles
              </Typography>
              <OutlinedInput
                id='cycles'
                value={settings.cycles}
                disabled={!isIdle}
                error={cycles === undefined}
                onChange={(event) => change({ cycles: event.target.value })}
                inputProps={{ inputMode: 'numeric' }}
                sx={{ width: 70, flexShrink: 0 }}
              />
              <FormControlLabel
                label='Stop if a command fails'
                disabled={!isIdle}
                control={
                  <Checkbox
                    size='small'
                    checked={settings.stopOnFailure}
                    onChange={(_, stopOnFailure) => change({ stopOnFailure })}
                  />
                }
                slotProps={{ typography: { variant: 'body2', noWrap: true } }}
              />
            </Stack>
          </Stack>
        </Panel>
        <LoopLog entries={loop.entries} onClear={() => runner.clear()} />
      </Stack>
    </Box>
  );
}
