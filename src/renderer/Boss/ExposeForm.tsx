/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: ExposeForm.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Camera, Square } from 'lucide-react';
import React from 'react';
import { CommandButton, CommandText } from 'renderer/components';
import { useFeedback, useIsCurrent, useKeyword } from 'renderer/hooks';
import { getStrings } from 'renderer/keywords';
import {
  DEFAULT_EXPOSE,
  type ExposeOptions,
  type Exposure,
  type Flavour,
  FLAVOURS,
  parseExposure,
} from './expose';

interface ExposeFormProps {
  getCommand: (exposure: Exposure) => string;
  /** Why it is not possible to expose now, if there is a reason. */
  problem: string | undefined;
  /** Sent one after the other, but only if the previous one succeeded. */
  abortCommands: readonly string[];
  canAbort: boolean;
  /** Whether the command can take several exposures. */
  hasCount?: boolean;
}

/** The options of an exposure, and the buttons to start and stop it. */
export default function ExposeForm(props: ExposeFormProps) {
  const {
    getCommand,
    problem,
    abortCommands,
    canAbort,
    hasCount = false,
  } = props;
  const { confirm, send } = useFeedback();
  const macrosKeyword = useKeyword('hal.running_macros');
  const isCurrent = useIsCurrent();

  const [options, setOptions] = React.useState(DEFAULT_EXPOSE);
  const change = (values: Partial<ExposeOptions>) =>
    setOptions((current) => ({ ...current, ...values }));
  // The command that is running, since the form can change in the meantime.
  const [sent, setSent] = React.useState<string | null>(null);
  const [isStopping, setStopping] = React.useState(false);

  const { exposure, errors } = parseExposure(options);
  const command = exposure && getCommand(exposure);
  const macros = isCurrent(macrosKeyword)
    ? getStrings(macrosKeyword).filter(Boolean)
    : [];

  // The state can change while the user reads the questions.
  const last = React.useRef({ problem, canAbort });
  React.useEffect(() => {
    last.current = { problem, canAbort };
  }, [problem, canAbort]);

  const beforeExpose = async () => {
    if (!command) return null;
    if (macros.length > 0) {
      const accepted = await confirm({
        title: 'Expose BOSS?',
        message: `HAL is running ${macros.join(', ')}, which may also expose BOSS.`,
        accept: 'Expose',
      });
      if (!accepted) return null;
    }
    if (last.current.problem !== undefined) return false;
    setSent(command);
    return true;
  };

  const abort = async () => {
    const accepted = await confirm({
      title: 'Stop the exposure?',
      message: 'The exposure is discarded, without reading it.',
      accept: 'Stop',
    });
    // During the readout it would fail, but the image would be lost.
    if (!accepted || !last.current.canAbort) return;
    for (const abortCommand of abortCommands) {
      if (!(await send(abortCommand, { showFailure: true }))) return;
    }
  };

  const handleStop = async () => {
    setStopping(true);
    try {
      await abort();
    } finally {
      setStopping(false);
    }
  };

  const isBias = options.flavour === 'bias';
  const error = errors.time ?? errors.count;

  return (
    <Stack spacing={1.25} sx={{ pt: 1 }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: hasCount ? '4fr 4fr 3fr' : '1fr 1fr',
          gap: 1,
          '& > *': { minWidth: 0 },
        }}
      >
        <TextField
          select
          label='Type'
          value={options.flavour}
          onChange={(event) =>
            // The times of each type are very different.
            change({ flavour: event.target.value as Flavour, time: '' })
          }
        >
          {Object.entries(FLAVOURS).map(([flavour, text]) => (
            <MenuItem key={flavour} value={flavour}>
              {text}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label='Exposure time'
          value={isBias ? '-' : options.time}
          disabled={isBias}
          error={errors.time !== undefined}
          onChange={(event) => change({ time: event.target.value })}
          slotProps={{
            htmlInput: { autoComplete: 'off' },
            input: {
              endAdornment: <InputAdornment position='end'>s</InputAdornment>,
            },
          }}
        />
        {hasCount && (
          <TextField
            label='Count'
            value={options.count}
            error={errors.count !== undefined}
            onChange={(event) => change({ count: event.target.value })}
            slotProps={{
              htmlInput: {
                'aria-label': 'Number of exposures',
                autoComplete: 'off',
              },
            }}
          />
        )}
      </Box>
      <CommandText
        label='Exposure command'
        command={sent ?? command}
        placeholder='Write the exposure time to see the command'
      />
      {!sent && !isStopping && (error ?? problem) && (
        <Typography
          variant='body2'
          sx={{ color: error ? 'error.main' : 'text.secondary' }}
        >
          {error ?? problem}
        </Typography>
      )}
      <Stack direction='row' spacing={1}>
        <CommandButton
          variant='contained'
          startIcon={<Camera size={15} />}
          command={() => sent ?? command ?? ''}
          before={beforeExpose}
          // Also while it is running, unlike other commands. To stop waiting for it would
          // allow to send another one, which disturbs the exposure.
          disabled={sent !== null || !command || problem !== undefined}
          onStateChange={(state) => {
            if (state !== 'running') setSent(null);
          }}
        >
          Expose
        </CommandButton>
        <Button
          color='error'
          startIcon={<Square size={14} />}
          disabled={!canAbort || isStopping}
          onClick={() => void handleStop()}
        >
          Stop
        </Button>
      </Stack>
    </Stack>
  );
}
