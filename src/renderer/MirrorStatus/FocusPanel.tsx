/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: FocusPanel.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Minus, Plus } from 'lucide-react';
import React from 'react';
import { CommandButton, Panel, Value } from 'renderer/components';
import { useIsCurrent, useKeyword } from 'renderer/hooks';
import {
  DEFAULT_INCREMENT,
  getMoveFocusCommand,
  getSetFocusCommand,
  INCREMENTS,
} from './focus';
import { formatValues } from './mirror';

/** That of the fields. */
const CONTROL_HEIGHT = 34;

type Action = 'set' | 'decrease' | 'increase';

/**
 * The focus offset of the secondary mirror, and controls to change it. The commands have
 * only one value, so they are in the tooltips of the buttons.
 */
export default function FocusPanel() {
  const isCurrent = useIsCurrent();
  const focus = useKeyword('tcc.SecFocus');
  const [text, setText] = React.useState('');
  const [increment, setIncrement] = React.useState(DEFAULT_INCREMENT);
  // Only one command at a time, whose values cannot change while it runs.
  const [running, setRunning] = React.useState<Action | null>(null);

  const command = getSetFocusCommand(text);
  const isWrong = text.trim() !== '' && command === undefined;

  const getButtonProps = (action: Action) => ({
    disabled: running !== null && running !== action,
    onStateChange: (state: string) =>
      setRunning((current) => {
        if (state === 'running') return action;
        return current === action ? null : current;
      }),
  });
  const decrease = getMoveFocusCommand(-increment);
  const increase = getMoveFocusCommand(increment);

  return (
    <Panel title='Secondary focus'>
      <Stack
        direction='row'
        spacing={1}
        sx={{
          alignItems: 'center',
          '& > span, & > div > span': { display: 'flex' },
          '& button': { height: CONTROL_HEIGHT },
        }}
      >
        <Stack
          direction='row'
          spacing={1}
          // With a fixed width the fields do not move when the value changes.
          sx={{ alignItems: 'center', width: 220 }}
        >
          <Typography variant='body2' color='textSecondary'>
            Current
          </Typography>
          <Value current={isCurrent(focus)}>
            {formatValues(focus, 1, 1, true)[0]} μm
          </Value>
        </Stack>
        <Stack
          direction='row'
          spacing={1}
          sx={{ flexGrow: 1, alignItems: 'center' }}
        >
          {/* At the left of the field, instead of above it, to use less space. */}
          <Typography variant='body2' color='textSecondary'>
            New
          </Typography>
          <TextField
            value={text}
            onChange={(event) => setText(event.target.value)}
            error={isWrong}
            disabled={running !== null}
            sx={{ width: 150 }}
            slotProps={{
              htmlInput: { 'aria-label': 'New focus', autoComplete: 'off' },
              input: {
                endAdornment: (
                  <InputAdornment position='end'>μm</InputAdornment>
                ),
              },
            }}
          />
          <CommandButton
            {...getButtonProps('set')}
            variant='contained'
            command={command ?? ''}
            disabled={
              command === undefined || (running !== null && running !== 'set')
            }
            tooltip={command ?? 'Write the new focus as a number'}
            aria-label='Set the focus'
          >
            Set
          </CommandButton>
        </Stack>
        <CommandButton
          {...getButtonProps('decrease')}
          command={decrease}
          tooltip={decrease}
          aria-label={`Decrease the focus by ${increment} μm`}
        >
          <Minus size={15} />
        </CommandButton>
        <TextField
          select
          value={increment}
          onChange={(event) => setIncrement(Number(event.target.value))}
          disabled={running !== null}
          sx={{ width: 110 }}
          slotProps={{
            select: { SelectDisplayProps: { 'aria-label': 'Increment' } },
          }}
        >
          {INCREMENTS.map((value) => (
            <MenuItem key={value} value={value}>
              {value} μm
            </MenuItem>
          ))}
        </TextField>
        <CommandButton
          {...getButtonProps('increase')}
          command={increase}
          tooltip={increase}
          aria-label={`Increase the focus by ${increment} μm`}
        >
          <Plus size={15} />
        </CommandButton>
      </Stack>
    </Panel>
  );
}
