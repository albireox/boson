/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: LcoCollimator.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, InputAdornment, MenuItem, Stack, TextField } from '@mui/material';
import { Move as MoveIcon } from 'lucide-react';
import React from 'react';
import {
  CommandButton,
  CommandText,
  SegmentedControl,
} from 'renderer/components';
import {
  useFeedback,
  useIsCurrent,
  useIsExposing,
  useKeywords,
} from 'renderer/hooks';
import CollimatorPanel from './CollimatorPanel';
import {
  CENTER_COMMAND,
  DEFAULT_MOVE,
  getMove,
  type Move,
  MOTOR_OPTIONS,
  type MotorOption,
  type MoveMode,
} from './collimatorMove';
import { COLLIMATOR_KEYWORDS, getMotors } from './yao';

const MODES = { relative: 'Relative', absolute: 'Absolute' };

/** The collimator at LCO, and a form to move it. */
export default function LcoCollimator() {
  const keywords = useKeywords(COLLIMATOR_KEYWORDS);
  const isCurrent = useIsCurrent();
  const isExposing = useIsExposing({ camera: 'boss' });
  const { confirm } = useFeedback();

  const [move, setMove] = React.useState(DEFAULT_MOVE);
  const change = (values: Partial<Move>) =>
    setMove((current) => ({ ...current, ...values }));
  // The command that is running, since the form can change in the meantime.
  const [sent, setSent] = React.useState<string | null>(null);
  const [isCentering, setCentering] = React.useState(false);

  const motors = getMotors(keywords);
  const { command, problem, after } = getMove(
    move,
    motors.map(({ position, positionKeyword }) =>
      isCurrent(positionKeyword) ? position : undefined
    )
  );

  const beforeMove = async () => {
    if (!command) return null;
    if (isExposing) {
      const accepted = await confirm({
        title: 'Move the collimator?',
        message: `BOSS is exposing, and "${command}" can ruin the exposure.`,
        accept: 'Move',
      });
      if (!accepted) return null;
    }
    setSent(command);
    return true;
  };

  // It does not depend on the form, so it always asks.
  const beforeCenter = async () => {
    const accepted = await confirm({
      title: 'Center the collimator?',
      message: `This moves the three motors to their central position.${
        isExposing ? ' BOSS is exposing, and this can ruin the exposure.' : ''
      }`,
      accept: 'Center',
    });
    return accepted || null;
  };

  return (
    <CollimatorPanel
      unit='μm'
      rows={motors.map((motor, index) => ({
        name: motor.name,
        position: motor.position?.toString() ?? '?',
        after: command ? (after[index]?.toString() ?? '?') : '-',
        isPositionCurrent: isCurrent(motor.positionKeyword),
        status: motor.status,
        isStatusCurrent: isCurrent(motor.statusKeyword),
      }))}
    >
      <Stack spacing={1.5} sx={{ px: 2, py: 1.5 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 1.5,
            alignItems: 'start',
          }}
        >
          <TextField
            select
            label='Motors'
            value={move.motor}
            onChange={(event) =>
              change({ motor: event.target.value as MotorOption })
            }
          >
            {Object.entries(MOTOR_OPTIONS).map(([motor, text]) => (
              <MenuItem key={motor} value={motor}>
                {text}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label={move.mode === 'relative' ? 'Distance' : 'Position'}
            value={move.value}
            onChange={(event) => change({ value: event.target.value })}
            error={problem !== undefined}
            helperText={problem}
            slotProps={{
              htmlInput: { autoComplete: 'off' },
              input: {
                endAdornment: (
                  <InputAdornment position='end'>μm</InputAdornment>
                ),
              },
            }}
          />
        </Box>
        <SegmentedControl
          label='Mode'
          options={MODES}
          value={move.mode}
          // The same number would be a very different move.
          onChange={(mode) => change({ mode: mode as MoveMode, value: '' })}
        />
        <CommandText
          label='Collimator command'
          command={sent ?? command}
          placeholder='Write a value to see the command'
        />
        <Stack direction='row' spacing={1}>
          <CommandButton
            startIcon={<MoveIcon size={15} />}
            variant='contained'
            command={() => sent ?? command ?? ''}
            before={beforeMove}
            disabled={isCentering || (!command && !sent)}
            onStateChange={(state) => {
              if (state !== 'running') setSent(null);
            }}
          >
            Move
          </CommandButton>
          <CommandButton
            command={CENTER_COMMAND}
            before={beforeCenter}
            disabled={sent !== null}
            onStateChange={(state) => setCentering(state === 'running')}
          >
            Center
          </CommandButton>
        </Stack>
      </Stack>
    </CollimatorPanel>
  );
}
