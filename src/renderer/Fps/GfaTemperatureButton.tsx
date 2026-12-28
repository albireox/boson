/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: GfaTemperatureButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Stack, TextField, Typography } from '@mui/material';
import React from 'react';
import { CommandButton } from 'renderer/components';
import { useFeedback } from 'renderer/hooks';
import {
  DEFAULT_TEMPERATURE,
  getTemperatureCommand,
  TEMPERATURE_LIMITS,
} from './gfaTemperature';

const TITLE = 'Set the temperature of the GFAs';
const { min, max } = TEMPERATURE_LIMITS;
const INVALID_TEXT = `The temperature must be a number between ${min} and ${max} °C.`;

interface QuestionProps {
  onCommandChange: (command: string | undefined) => void;
}

function Question({ onCommandChange }: QuestionProps) {
  const [value, setValue] = React.useState(DEFAULT_TEMPERATURE);
  const command = getTemperatureCommand(value);

  return (
    <>
      <div>
        This sets the temperature of the CCDs of all the GFAs, but not of the
        FVC. The command does not finish until they reach it, which can take
        some time.
      </div>
      <TextField
        autoFocus
        fullWidth
        label='Temperature (°C)'
        value={value}
        error={command === undefined}
        helperText={command === undefined ? INVALID_TEXT : undefined}
        onChange={(event) => {
          setValue(event.target.value);
          onCommandChange(getTemperatureCommand(event.target.value));
        }}
        sx={{ mt: 2 }}
      />
      {command && (
        <Typography variant='caption' component='div' sx={{ pt: 1 }}>
          {command}
        </Typography>
      )}
    </>
  );
}

/** A button to set the temperature of all the GFAs, which asks for the value. */
export default function GfaTemperatureButton() {
  const { confirm, showError } = useFeedback();
  // The one in the last question.
  const command = React.useRef<string | undefined>(undefined);

  const ask = async () => {
    command.current = getTemperatureCommand(DEFAULT_TEMPERATURE);
    const accepted = await confirm({
      title: `${TITLE}?`,
      message: (
        <Question
          // Do not keep the answer to the previous question.
          key={Date.now()}
          onCommandChange={(newCommand) => {
            command.current = newCommand;
          }}
        />
      ),
      accept: 'Set',
    });
    if (!accepted) return null;
    if (command.current) return true;
    showError(INVALID_TEXT);
    return null;
  };

  return (
    <Stack direction='row' spacing={0.75} sx={{ alignItems: 'center' }}>
      <Typography variant='body2' sx={{ flexGrow: 1 }}>
        CCD temperature
      </Typography>
      <CommandButton
        size='small'
        // Only sent if there is one. See `ask`.
        command={() => command.current ?? ''}
        before={ask}
        tooltip={TITLE}
        runningTooltip='Waiting for the GFAs to reach the temperature. Click to stop waiting'
        aria-label={TITLE}
        sx={{ minWidth: 44 }}
      >
        Set
      </CommandButton>
    </Stack>
  );
}
