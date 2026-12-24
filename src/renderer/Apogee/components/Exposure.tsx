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
  TextField,
  Tooltip,
} from '@mui/material';
import { X } from 'lucide-react';
import React from 'react';
import { sendCommand } from 'renderer/api';
import { WindowContent } from 'renderer/components';
import { useIsCurrent, useKeywordListener, useKeywords } from 'renderer/hooks';
import { STOP_EXPOSURE } from '../commands';
import {
  type DitherChoice,
  getDitherCommand,
  getExposeCommand,
  exposeReducer,
  getDitherRange,
  getOptions,
  initialExposeState,
  isValidPosition,
  isValidReads,
} from '../expose';
import { runSequence } from '../sequence';
import { isApogeeExposing } from '../status';
import useDeviceCommand from '../useDeviceCommand';
import { toNumber } from '../values';
import Row from './Row';
import Value, { getValueColor } from './Value';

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
      ? '? sec'
      : `${Math.round(Number(options.reads) * timePerRead)} sec`;

  const expose = async () => {
    if (running.current) return;
    running.current = true;
    cancelled.current = false;
    setIsCancelled(false);
    setIsRunning(true);

    await runSequence({
      dither: () => getDitherCommand(state, range),
      expose: () => getExposeCommand(state, comment),
      send: (command) => sendCommand(command),
      isCancelled: () => cancelled.current,
      onMessage,
    });

    running.current = false;
    setIsRunning(false);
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
      <WindowContent sx={{ px: 2, py: 1 }}>
        {children}

        <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1 }}>
          <Row label='Dither'>
            <TextField
              select
              value={options.dither}
              onChange={(event) => setOption('dither', event.target.value)}
              slotProps={{ htmlInput: { 'aria-label': 'Dither' } }}
              sx={[{ width: 170 }, inputColor('dither', isCurrent(position))]}
            >
              <MenuItem value='A'>{namedLabel('A', 0)}</MenuItem>
              <MenuItem value='B'>{namedLabel('B', 1)}</MenuItem>
              <MenuItem value='Any'>Any</MenuItem>
            </TextField>
            {options.dither === 'Any' && (
              <>
                <TextField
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
                    { width: 80 },
                    inputColor('position', isCurrent(position)),
                  ]}
                />
                <Value current>pixels</Value>
              </>
            )}
          </Row>
          <Row label='Exp type'>
            <TextField
              select
              value={options.type}
              onChange={(event) => setOption('type', event.target.value)}
              slotProps={{ htmlInput: { 'aria-label': 'Exposure type' } }}
              sx={[{ width: 170 }, inputColor('type', isCurrent(exposure))]}
            >
              {types.map((type) => (
                <MenuItem key={type} value={type}>
                  {type}
                </MenuItem>
              ))}
            </TextField>
          </Row>
          <Row label='Num reads'>
            <TextField
              value={options.reads}
              error={!validReads}
              onChange={(event) => setOption('reads', event.target.value)}
              slotProps={{
                htmlInput: {
                  'aria-label': 'Number of reads',
                  inputMode: 'numeric',
                },
              }}
              sx={[{ width: 80 }, inputColor('reads', isCurrent(exposure))]}
            />
            <Value current={isCurrent(readTime)}>{estimate}</Value>
          </Row>
          <Row label='Comment'>
            <TextField
              fullWidth
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              slotProps={{ htmlInput: { 'aria-label': 'Comment' } }}
            />
          </Row>
        </Box>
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
