/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Exposure.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { X } from 'lucide-react';
import React from 'react';
import { sendCommand } from 'renderer/api';
import {
  CommandText,
  getValueColor,
  Panel,
  Value,
  WindowContent,
} from 'renderer/components';
import { useIsCurrent, useKeywordListener, useKeywords } from 'renderer/hooks';
import { STOP_EXPOSURE } from '../commands';
import {
  type DitherChoice,
  getDitherCommand,
  getExposeCommand,
  exposeReducer,
  getDitherRange,
  getOptions,
  getSequenceCommands,
  initialExposeState,
  isValidPosition,
  isValidReads,
} from '../expose';
import { runSequence } from '../sequence';
import { isApogeeExposing } from '../status';
import useDeviceCommand from '../useDeviceCommand';
import { toNumber } from '../values';

const STOP_MESSAGES = {
  running: 'stop running',
  success: 'stop finished',
  failure: 'stop failed',
};

interface ExposureProps {
  message: string;
  onMessage: (message: string) => void;
  /** The status of the devices, above the options of the exposure. */
  children: React.ReactNode;
}

/** The options of an exposure, and the buttons to start and stop it. */
export default function Exposure(props: ExposureProps) {
  const { message, onMessage, children } = props;

  const keywords = useKeywords([
    'apogee.ditherPosition',
    'apogee.ditherLimits',
    'apogee.ditherNamedPositions',
    'apogee.exposureState',
    'apogee.utrReadTime',
  ]);
  const isCurrent = useIsCurrent();

  const [state, dispatch] = React.useReducer(exposeReducer, initialExposeState);
  useKeywordListener(
    [
      'apogee.ditherPosition',
      'apogee.exposureTypeList',
      'apogee.exposureState',
    ],
    ({ name, values }) =>
      dispatch({
        name: name as
          | 'apogee.ditherPosition'
          | 'apogee.exposureState'
          | 'apogee.exposureTypeList',
        values,
      })
  );

  const [comment, setComment] = React.useState('');
  const [isRunning, setIsRunning] = React.useState(false);
  // The commands that are running, since the form can change in the meantime.
  const [sent, setSent] = React.useState<string[] | null>(null);
  const [isCancelled, setIsCancelled] = React.useState(false);
  const running = React.useRef(false);
  const cancelled = React.useRef(false);
  const stop = useDeviceCommand(onMessage);

  const position = keywords['apogee.ditherPosition'];
  const exposure = keywords['apogee.exposureState'];
  const readTime = keywords['apogee.utrReadTime'];

  const options = getOptions(state);
  const range = getDitherRange(keywords['apogee.ditherLimits']?.values);
  const named = keywords['apogee.ditherNamedPositions']?.values;
  const namedLabel = (name: DitherChoice, index: number) => {
    const pixels = toNumber(named?.[index]);
    return pixels === null ? name : `${name}: ${pixels.toFixed(1)} pixels`;
  };
  const types = state.types.includes(options.type)
    ? state.types
    : [...state.types, options.type];

  const exposing = isApogeeExposing(exposure?.values);
  const validReads = isValidReads(options.reads);
  const timePerRead = toNumber(readTime?.values[0]);
  const estimate = !validReads
    ? ''
    : timePerRead === null
      ? '? s'
      : `${Math.round(Number(options.reads) * timePerRead)} s`;

  const { commands, problem } = getSequenceCommands(state, range, comment);

  const expose = async () => {
    if (running.current) return;
    running.current = true;
    cancelled.current = false;
    setIsCancelled(false);
    setIsRunning(true);
    setSent(commands ?? null);

    await runSequence({
      dither: () => getDitherCommand(state, range),
      expose: () => getExposeCommand(state, comment),
      send: (command) => sendCommand(command),
      isCancelled: () => cancelled.current,
      onMessage,
    });

    running.current = false;
    setIsRunning(false);
    setSent(null);
  };

  const cancel = () => {
    cancelled.current = true;
    setIsCancelled(true);
    onMessage(
      'Cancel requested; the current command will finish before cancellation'
    );
  };

  // Grey if it shows a value that is not current.
  const inputColor = (field: keyof typeof options, current: boolean) => ({
    '& .MuiInputBase-input': {
      color: getValueColor(state.user[field] !== undefined || current),
    },
  });
  const setOption = (field: keyof typeof options, value: string) =>
    dispatch({ name: 'user', field, value });

  return (
    <>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack spacing={1.5}>
          {children}

          <Panel title='New exposure'>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
              <TextField
                select
                label='Dither'
                value={options.dither}
                onChange={(event) => setOption('dither', event.target.value)}
                sx={[
                  { flex: '2 1 170px' },
                  inputColor('dither', isCurrent(position)),
                ]}
              >
                <MenuItem value='A'>{namedLabel('A', 0)}</MenuItem>
                <MenuItem value='B'>{namedLabel('B', 1)}</MenuItem>
                <MenuItem value='Any'>Any</MenuItem>
              </TextField>
              {options.dither === 'Any' && (
                <TextField
                  label='Position (pixels)'
                  value={options.position}
                  error={!isValidPosition(options.position, range)}
                  onChange={(event) =>
                    setOption('position', event.target.value)
                  }
                  title={
                    range
                      ? `Allowed range: ${range.minimum} to ${range.maximum} pixels`
                      : 'Desired dither position in pixels'
                  }
                  slotProps={{
                    htmlInput: {
                      'aria-label': 'Dither position',
                      inputMode: 'decimal',
                    },
                  }}
                  sx={[
                    { flex: '1 1 120px' },
                    inputColor('position', isCurrent(position)),
                  ]}
                />
              )}
              <TextField
                select
                label='Type'
                value={options.type}
                onChange={(event) => setOption('type', event.target.value)}
                sx={[
                  { flex: '2 1 130px' },
                  inputColor('type', isCurrent(exposure)),
                ]}
              >
                {types.map((type) => (
                  <MenuItem key={type} value={type}>
                    {type}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label='Reads'
                title='Number of reads, and the exposure time'
                value={options.reads}
                error={!validReads}
                onChange={(event) => setOption('reads', event.target.value)}
                slotProps={{
                  htmlInput: {
                    'aria-label': 'Number of reads',
                    inputMode: 'numeric',
                  },
                  input: {
                    endAdornment: (
                      <Value
                        current={isCurrent(readTime)}
                        sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                      >
                        {estimate}
                      </Value>
                    ),
                  },
                }}
                sx={[
                  { flex: '1 1 140px' },
                  inputColor('reads', isCurrent(exposure)),
                ]}
              />
              <TextField
                label='Comment'
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                sx={{ flex: '1 1 100%' }}
              />
            </Box>
            <Box sx={{ mt: 1.5 }}>
              <CommandText
                label='Exposure commands'
                command={sent ?? commands}
                placeholder='Correct the options to see the commands'
              />
            </Box>
            {!sent && problem && (
              <Typography variant='body2' sx={{ mt: 1, color: 'error.main' }}>
                {problem}
              </Typography>
            )}
          </Panel>
        </Stack>
      </WindowContent>

      <Box
        sx={{
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 2,
          py: 1,
          borderTop: 1,
          borderColor: 'divider',
        }}
      >
        <Box
          role='status'
          title={message}
          sx={{
            flexGrow: 1,
            minWidth: 0,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            typography: 'caption',
            color: 'text.secondary',
          }}
        >
          {message}
        </Box>
        <Button
          variant='contained'
          disabled={isRunning || exposing}
          onClick={() => void expose()}
        >
          Expose
        </Button>
        <Button
          color={exposing ? 'error' : 'primary'}
          disabled={!exposing || stop.isRunning}
          onClick={() => void stop.run(STOP_EXPOSURE, STOP_MESSAGES)}
        >
          Stop
        </Button>
        <Tooltip title='Cancel exposure sequence'>
          <span>
            <IconButton
              aria-label='Cancel exposure sequence'
              disabled={!isRunning || isCancelled}
              onClick={cancel}
            >
              <X size={17} />
            </IconButton>
          </span>
        </Tooltip>
      </Box>
    </>
  );
}
