/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Collimator.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Button, MenuItem, TextField, Typography } from '@mui/material';
import { Minus, Plus } from 'lucide-react';
import React from 'react';
import { Value } from 'renderer/components';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import { getCollimatorMoveCommand } from '../commands';
import { getCollimatorState } from '../status';
import useDeviceCommand from '../useDeviceCommand';
import { toNumber } from '../values';
import Row from './Row';
import Section from './Section';

const AXES = [
  {
    axis: 'piston',
    label: 'Piston',
    units: 'μm',
    decimals: 0,
    increment: '25',
    increments: ['10', '25', '50', '100'],
  },
  {
    axis: 'pitch',
    label: 'Pitch',
    units: 'pix',
    decimals: 2,
    increment: '0.75',
    increments: ['0.1', '0.25', '0.5', '0.75', '1', '2'],
  },
  {
    axis: 'yaw',
    label: 'Yaw',
    units: 'pix',
    decimals: 2,
    increment: '0.75',
    increments: ['0.1', '0.25', '0.5', '0.75', '1', '2'],
  },
] as const;

interface AxisProps {
  config: (typeof AXES)[number];
  value: unknown;
  current: boolean;
  onMessage: (message: string) => void;
}

function Axis({ config, value, current, onMessage }: AxisProps) {
  const { axis, label, units, decimals, increments } = config;
  const [increment, setIncrement] = React.useState<string>(config.increment);
  const { isRunning, run } = useDeviceCommand(onMessage);
  const number = toNumber(value);

  const move = (sign: -1 | 1) =>
    void run(getCollimatorMoveCommand(axis, sign, increment), {
      running: `${axis} move running`,
      success: `${axis} move finished`,
      failure: `${axis} move failed`,
    });

  return (
    <Row label={label}>
      <Box sx={{ width: 76, textAlign: 'right' }}>
        <Value current={current}>
          {number === null ? '?' : `${number.toFixed(decimals)} ${units}`}
        </Value>
      </Box>
      <Box sx={{ display: 'flex', gap: 0.5 }}>
        {([-1, 1] as const).map((sign) => (
          <Button
            key={sign}
            size='small'
            aria-label={`${sign < 0 ? 'Decrease' : 'Increase'} ${axis}`}
            disabled={isRunning}
            onClick={() => move(sign)}
            sx={{ height: 28 }}
          >
            {sign < 0 ? <Minus size={14} /> : <Plus size={14} />}
          </Button>
        ))}
      </Box>
      <TextField
        select
        value={increment}
        disabled={isRunning}
        onChange={(event) => setIncrement(event.target.value)}
        slotProps={{ htmlInput: { 'aria-label': `${label} step` } }}
        sx={{ width: 116 }}
      >
        {increments.map((item) => (
          <MenuItem key={item} value={item}>
            <Typography variant='value'>
              {item} {units}
            </Typography>
          </MenuItem>
        ))}
      </TextField>
    </Row>
  );
}

export default function Collimator(props: {
  onMessage: (message: string) => void;
}) {
  const keywords = useKeywords([
    'apogee.collOrient',
    'apogee.collIndexer',
    'apogee.collLimitSwitch',
  ]);
  const isCurrent = useIsCurrent();

  const orient = keywords['apogee.collOrient'];
  const indexer = keywords['apogee.collIndexer'];
  const limits = keywords['apogee.collLimitSwitch'];

  return (
    <Section
      title='Collimator'
      name='collimator'
      summary={getCollimatorState(indexer?.values, limits?.values)}
      current={isCurrent(indexer)}
    >
      {AXES.map((config, index) => (
        <Axis
          key={config.axis}
          config={config}
          value={orient?.values[index]}
          current={isCurrent(orient)}
          onMessage={props.onMessage}
        />
      ))}
    </Section>
  );
}
