/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ExternalScript.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  InputAdornment,
  OutlinedInput,
  Stack,
} from '@mui/material';
import type { Script } from 'boson-script';
import React from 'react';
import {
  checkCommand,
  getScriptInfo,
  keywords,
  type ScriptInfo,
  sendCommand,
  sleep,
} from 'renderer/api';
import { BosonHeader, Field, Panel, WindowTitle } from 'renderer/components';
import { useConnectionStatus, useObservatory } from 'renderer/hooks';
import loadScript from './loadScript';
import parseParameter from './parseParameter';
import ScriptLog from './ScriptLog';
import ScriptRunner from './ScriptRunner';
import TextInput from './TextInput';

const STOP_REASON = 'by the user';

interface LoadedScriptProps {
  info: ScriptInfo;
  script: Script;
}

function LoadedScript({ info, script }: LoadedScriptProps) {
  const [runner] = React.useState(
    () =>
      new ScriptRunner({
        send: sendCommand,
        check: checkCommand,
        sleep,
        getValues: (name) => keywords.get(name)?.values ?? [],
      })
  );
  const { state, dryRun, messages, lines } = React.useSyncExternalStore(
    runner.subscribe,
    runner.getState
  );
  const isIdle = state === 'idle';

  // Request them now, so that their values are known when the script runs.
  React.useEffect(
    () => keywords.subscribe(script.keywords ?? [], () => {}),
    [script]
  );

  const parameters = Object.entries(script.parameters ?? {});
  const [texts, setTexts] = React.useState<Record<string, string>>(() =>
    Object.fromEntries(
      parameters.map(([name, { default: value }]) => [name, String(value)])
    )
  );
  const values = new Map(
    parameters.map(([name, parameter]) => [
      name,
      parseParameter(texts[name], parameter),
    ])
  );

  // The user has to ask for the commands to be sent.
  const [wantsDryRun, setWantsDryRun] = React.useState(true);

  const status = useConnectionStatus();
  const connectedAt = status?.state === 'connected' ? status.connectedAt : null;
  // Never continue in other connection, since it may be with a different server.
  React.useEffect(
    () => () => {
      if (connectedAt !== null && !runner.getState().dryRun) {
        runner.stop('the connection was lost');
      }
    },
    [connectedAt, runner]
  );

  const observatory = useObservatory();
  const isAvailable =
    info.observatories.length === 0 || info.observatories.includes(observatory);
  const canStart =
    isAvailable &&
    (wantsDryRun || connectedAt !== null) &&
    ![...values.values()].includes(null);

  const handleStart = () => {
    const valid = Object.fromEntries(
      [...values].flatMap(([name, value]) =>
        value === null ? [] : [[name, value]]
      )
    );
    void runner.start(script, valid, wantsDryRun);
  };

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>{info.name}</WindowTitle>
        {/* The header removes the margins of its children, but not of this label. */}
        <Box>
          <FormControlLabel
            label='Dry run'
            disabled={!isIdle}
            control={
              <Checkbox
                size='small'
                checked={isIdle ? wantsDryRun : dryRun}
                onChange={(_, checked) => setWantsDryRun(checked)}
              />
            }
            slotProps={{ typography: { variant: 'body2', noWrap: true } }}
          />
        </Box>
        {isIdle ? (
          <Button
            variant='contained'
            disabled={!canStart}
            onClick={handleStart}
          >
            Run
          </Button>
        ) : (
          <Button
            variant='contained'
            color='error'
            onClick={() => runner.stop(STOP_REASON)}
          >
            {state === 'running' ? 'Stop' : 'Do not wait'}
          </Button>
        )}
      </BosonHeader>
      <Stack spacing={1.5} sx={{ flexGrow: 1, minHeight: 0, px: 2, py: 1.5 }}>
        {!isAvailable && (
          <Alert severity='info'>
            This script is only for {info.observatories.join(' and ')}
          </Alert>
        )}
        {parameters.length > 0 && (
          <Panel title='Parameters'>
            <Stack spacing={0.5}>
              {parameters.map(([name, parameter]) => {
                const { label } = parameter;
                const change = (text: string) =>
                  setTexts({ ...texts, [name]: text });
                if (parameter.type === 'text') {
                  return (
                    <TextInput
                      key={name}
                      label={label}
                      placeholder={parameter.placeholder}
                      value={texts[name]}
                      isRunning={!isIdle}
                      // The scripts count from one.
                      current={name in lines ? lines[name] - 1 : null}
                      onChange={change}
                    />
                  );
                }
                return (
                  <Field key={name} label={label}>
                    <OutlinedInput
                      value={texts[name]}
                      disabled={!isIdle}
                      error={values.get(name) === null}
                      onChange={({ target }) => change(target.value)}
                      inputProps={{ 'aria-label': label }}
                      endAdornment={
                        parameter.unit && (
                          <InputAdornment position='end'>
                            {parameter.unit}
                          </InputAdornment>
                        )
                      }
                      sx={{ width: 120 }}
                    />
                  </Field>
                );
              })}
            </Stack>
          </Panel>
        )}
        {script.View && <script.View />}
        <ScriptLog messages={messages} />
      </Stack>
    </>
  );
}

/** The window of an external script. See `packages/boson-script`. */
export default function ExternalScript() {
  const [loaded, setLoaded] = React.useState<LoadedScriptProps | null>(null);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    getScriptInfo()
      .then(async (info) => {
        setLoaded({ info, script: await loadScript(info.url) });
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : String(reason));
      });
  }, []);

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
      {loaded ? (
        <LoadedScript {...loaded} />
      ) : (
        <>
          <BosonHeader>
            <WindowTitle>External script</WindowTitle>
          </BosonHeader>
          {error && (
            <Alert severity='error' sx={{ m: 2 }}>
              The script could not be loaded: {error}
            </Alert>
          )}
        </>
      )}
    </Box>
  );
}
