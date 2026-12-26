/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Scripts.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { LinearProgress, MenuItem, TextField, Typography } from '@mui/material';
import React from 'react';
import { sendCommand, watchReplies } from 'renderer/api';
import { CommandButton } from 'renderer/components';
import { useIsCurrent, useKeyword, useKeywordListener } from 'renderer/hooks';
import { getStrings } from 'renderer/keywords';
import { scriptCommands } from './commands';
import { ScriptSteps } from './ScriptSteps';
import Section from './Section';

interface ScriptStep {
  id: number;
  name: string;
  current: number;
}

export default function Scripts({ locked }: { locked: boolean }) {
  const available = getStrings(useKeyword('hal.available_scripts'))
    .filter(Boolean)
    .sort();
  const running = useKeyword('hal.running_scripts');
  const isRunning = getStrings(running).some(Boolean);
  const isCurrent = useIsCurrent();

  // Empty until HAL reports the scripts.
  const [selected, setSelected] = React.useState('');
  const selectedRef = React.useRef(selected);
  const [steps, setSteps] = React.useState<string[]>([]);
  // The last step of each script, and those that happened before selecting it.
  const [lastSteps, setLastSteps] = React.useState<
    ReadonlyMap<string, ScriptStep>
  >(new Map());
  const [resetId, setResetId] = React.useState(0);

  const [collector] = React.useState(() => new ScriptSteps());
  const request = React.useRef(0);
  React.useEffect(
    () =>
      watchReplies({
        onReplies: (replies) => collector.add(replies),
        onClear: () => {},
      }),
    [collector]
  );

  const selectScript = (script: string, resetProgress = true) => {
    selectedRef.current = script;
    setSelected(script);
    request.current += 1;
    const current = request.current;

    sendCommand(scriptCommands.getSteps(script), { internal: true })
      .then(async ({ commandId, succeeded }) => {
        if (!succeeded) return;
        const newSteps = await collector.wait(commandId);
        // Another script may have been selected in the meantime.
        if (current !== request.current) return;
        setSteps(newSteps);
        if (resetProgress) setResetId(lastId.current);
      })
      .catch(console.error);
  };

  const lastId = React.useRef(0);
  useKeywordListener(['hal.script_step'], (keyword) => {
    const [name, value] = getStrings(keyword);
    const current = Number(keyword.values[2]) || 0;
    lastId.current = keyword.id;
    setLastSteps((last) =>
      new Map(last).set(name, { id: keyword.id, name: value, current })
    );
  });

  useKeywordListener(['hal.available_scripts'], (keyword) => {
    if (selectedRef.current !== '') return;
    const [script] = getStrings(keyword).filter(Boolean).sort();
    if (script) selectScript(script);
  });

  // HAL can run several scripts, but we assume that there is only one.
  useKeywordListener(['hal.running_scripts'], (keyword) => {
    const [script] = getStrings(keyword).filter(Boolean);
    if (script) selectScript(script, false);
  });

  const step = selected ? lastSteps.get(selected) : undefined;
  const progress = step && step.id > resetId ? step.current : 0;
  const options =
    selected && !available.includes(selected)
      ? [...available, selected]
      : available;

  return (
    <Section
      title='Scripts'
      color='success'
      running={isRunning && isCurrent(running)}
      locked={locked}
      controls={
        <>
          <TextField
            select
            value={selected}
            disabled={isRunning}
            onChange={(event) => selectScript(event.target.value)}
            slotProps={{ select: { 'aria-label': 'Script' } }}
            sx={{ width: 200 }}
          >
            {options.map((script) => (
              <MenuItem key={script} value={script}>
                {script}
              </MenuItem>
            ))}
          </TextField>
          <LinearProgress
            aria-label='Script progress'
            variant='determinate'
            value={
              steps.length ? Math.min((progress / steps.length) * 100, 100) : 0
            }
            sx={{ flexGrow: 1 }}
          />
          <Typography variant='caption' color='textSecondary' noWrap>
            {progress} / {steps.length}
          </Typography>
        </>
      }
      actions={
        <CommandButton
          command={scriptCommands.run(selected)}
          abortCommand={scriptCommands.cancel(selected)}
          isRunning={isRunning}
          runningText='Stop'
          runningColor='error'
          disabled={!selected}
        >
          Run
        </CommandButton>
      }
    >
      {isRunning && step?.name && (
        <Typography variant='body2' color='textSecondary'>
          {step.name}
        </Typography>
      )}
    </Section>
  );
}
