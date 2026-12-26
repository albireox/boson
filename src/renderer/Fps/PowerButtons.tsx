/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: PowerButtons.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Checkbox,
  FormControlLabel,
  Stack,
  Typography,
} from '@mui/material';
import React from 'react';
import { CommandButton } from 'renderer/components';
import { useFeedback, useIsCurrent, useKeywords } from 'renderer/hooks';
import {
  getPowerCommand,
  getPowerDescription,
  getPowerWarning,
  POWER_WARNING_KEYWORDS,
  type PowerMode,
} from './power';

const MODES: PowerMode[] = ['on', 'off'];

interface QuestionProps {
  mode: PowerMode;
  onGfasChange: (gfas: boolean) => void;
}

/** The warnings change if the FPS starts to move while the question is open. */
function Question({ mode, onGfasChange }: QuestionProps) {
  const [gfas, setGfas] = React.useState(false);
  const warning = getPowerWarning(
    mode,
    useKeywords(POWER_WARNING_KEYWORDS),
    useIsCurrent()
  );

  return (
    <>
      <FormControlLabel
        label={`Also power ${mode} the GFAs`}
        control={
          <Checkbox
            checked={gfas}
            onChange={(_, checked) => {
              setGfas(checked);
              onGfasChange(checked);
            }}
          />
        }
        sx={{ color: 'text.primary', pb: 1 }}
      />
      <div>{getPowerDescription({ mode, gfas })}</div>
      {warning && (
        <Box role='alert' sx={{ color: 'warning.main', pt: 1 }}>
          {warning}
        </Box>
      )}
      <Typography variant='caption' component='div' sx={{ pt: 1 }}>
        {getPowerCommand({ mode, gfas })}
      </Typography>
    </>
  );
}

interface PowerButtonProps {
  mode: PowerMode;
  disabled: boolean;
  onRunningChange: (running: boolean) => void;
}

function PowerButton({ mode, disabled, onRunningChange }: PowerButtonProps) {
  const { confirm } = useFeedback();
  // The answer to the last question, which selects the command.
  const gfas = React.useRef(false);
  const title = `Power ${mode} the FPS`;

  const ask = async () => {
    gfas.current = false;
    const accepted = await confirm({
      title: `${title}?`,
      message: (
        <Question
          // Do not keep the answer to the previous question.
          key={Date.now()}
          mode={mode}
          onGfasChange={(checked) => {
            gfas.current = checked;
          }}
        />
      ),
      accept: `Power ${mode}`,
    });
    return accepted || null;
  };

  return (
    <CommandButton
      size='small'
      command={() => getPowerCommand({ mode, gfas: gfas.current })}
      before={ask}
      tooltip={title}
      aria-label={title}
      disabled={disabled}
      onStateChange={(state) => onRunningChange(state === 'running')}
      sx={{ minWidth: 44 }}
    >
      {mode === 'on' ? 'On' : 'Off'}
    </CommandButton>
  );
}

/** Buttons to power the FPS on and off. They ask whether to include the GFAs. */
export default function PowerButtons() {
  // Only one at the same time, since they change the same devices.
  const [running, setRunning] = React.useState<PowerMode | null>(null);

  return (
    <Stack direction='row' spacing={0.75} sx={{ alignItems: 'center', pt: 1 }}>
      <Typography variant='body2' sx={{ flexGrow: 1 }}>
        Power the FPS
      </Typography>
      {MODES.map((mode) => (
        <PowerButton
          key={mode}
          mode={mode}
          disabled={running !== null && running !== mode}
          onRunningChange={(isRunning) =>
            setRunning((current) => {
              if (isRunning) return mode;
              return current === mode ? null : current;
            })
          }
        />
      ))}
    </Stack>
  );
}
