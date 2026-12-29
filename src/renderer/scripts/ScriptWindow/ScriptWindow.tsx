/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: ScriptWindow.tsx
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
import { checkCommand, keywords, sendCommand, sleep } from 'renderer/api';
import { BosonHeader, Field, Panel, WindowTitle } from 'renderer/components';
import { useConnectionStatus, useObservatory } from 'renderer/hooks';
import groupCheckboxes from './groupCheckboxes';
import parseParameter from './parseParameter';
import ScriptLog from './ScriptLog';
import ScriptRunner, { type ScriptSettingValues } from './ScriptRunner';
import TextInput from './TextInput';

const STOP_REASON = 'by the user';

interface ScriptWindowProps {
  name: string;
  /** Where it can be used. Empty if it is in all of them. */
  observatories?: readonly string[];
  script: Script;
  /** The current values of its settings. */
  settings?: ScriptSettingValues;
  /** Whether it can show the commands without sending them, which is the default. */
  hasDryRun?: boolean;
}

/**
 * The contents of the window of a script, external or not. It does not send anything until
 * the user asks for it.
 */
export default function ScriptWindow(props: ScriptWindowProps) {
  const {
    name: title,
    observatories = [],
    script,
    settings,
    hasDryRun = true,
  } = props;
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
  const rows = groupCheckboxes(parameters);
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
  const [wantsDryRun, setWantsDryRun] = React.useState(hasDryRun);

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
    observatories.length === 0 || observatories.includes(observatory);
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
    void runner.start(script, valid, wantsDryRun, settings);
  };

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>{title}</WindowTitle>
        {/* The header removes the margins of its children, but not of this label. */}
        {hasDryRun && (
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
        )}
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
            This script is only for {observatories.join(' and ')}
          </Alert>
        )}
        {parameters.length > 0 && (
          <Panel title='Parameters'>
            <Stack spacing={0.5}>
              {rows.map((row) => {
                const [name, parameter] = row[0];
                const { label } = parameter;
                const change = (text: string) =>
                  setTexts({ ...texts, [name]: text });
                if (parameter.type === 'boolean') {
                  return (
                    // The outer stack sets the margins of its children.
                    <Box key={name}>
                      <Stack
                        direction='row'
                        // The boxes, without their padding, are aligned with the labels.
                        sx={{ flexWrap: 'wrap', columnGap: 2, ml: -0.75 }}
                      >
                        {row.map(([option, { label: text }]) => (
                          <FormControlLabel
                            key={option}
                            label={text}
                            disabled={!isIdle}
                            control={
                              <Checkbox
                                size='small'
                                checked={values.get(option) === true}
                                onChange={(_, checked) =>
                                  setTexts({
                                    ...texts,
                                    [option]: String(checked),
                                  })
                                }
                              />
                            }
                            slotProps={{ typography: { variant: 'body2' } }}
                            sx={{ m: 0 }}
                          />
                        ))}
                      </Stack>
                    </Box>
                  );
                }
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
