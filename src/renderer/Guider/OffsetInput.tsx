/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: OffsetInput.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { IconButton, InputAdornment, TextField } from '@mui/material';
import { SendHorizontal } from 'lucide-react';
import React from 'react';
import { useFeedback } from 'renderer/hooks';
import { getOffsetCommand, parseNumber } from './logic';

/** Sends an offset to an axis. Empty if the axis does not accept them. */
export default function OffsetInput({ axis }: { axis: string }) {
  const { send } = useFeedback();
  const [offset, setOffset] = React.useState('');
  const [hasFailed, setHasFailed] = React.useState(false);
  const [isRunning, setIsRunning] = React.useState(false);

  if (getOffsetCommand(axis, 0) === null) return null;

  const handleSend = async () => {
    if (isRunning || offset === '') return;

    const value = parseNumber(offset);
    const command = value === null ? null : getOffsetCommand(axis, value);
    if (command === null) {
      setHasFailed(true);
      return;
    }

    setIsRunning(true);
    const succeeded = await send(command);
    setIsRunning(false);
    setHasFailed(!succeeded);
    if (succeeded) setOffset('');
  };

  return (
    <TextField
      fullWidth
      value={offset}
      error={hasFailed}
      disabled={isRunning}
      onChange={(event) => {
        setOffset(event.target.value);
        setHasFailed(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') void handleSend();
      }}
      slotProps={{
        htmlInput: { 'aria-label': `${axis} offset` },
        input: {
          sx: { pr: 0.5 },
          endAdornment: (
            <InputAdornment position='end'>
              <IconButton
                aria-label={`Send ${axis} offset`}
                disabled={isRunning}
                onClick={() => void handleSend()}
              >
                <SendHorizontal size={15} />
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
