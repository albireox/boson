/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: BossCalibrations.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Checkbox,
  FormControlLabel,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import React from 'react';
import { getExposeProblem } from 'renderer/Boss/bossIcc';
import SequenceWindow from 'renderer/scripts/CommandSequence';
import { ObservatoryWindow, Panel } from 'renderer/components';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import { getString } from 'renderer/keywords';
import {
  DEFAULT_CALIBRATIONS,
  getCalibrations,
  LAMPS_OFF,
  type NumericOption,
} from './calibrations';

const TITLE = 'BOSS calibrations';

function Calibrations() {
  const [options, setOptions] = React.useState(DEFAULT_CALIBRATIONS);
  const keywords = useKeywords(['boss.exposureState', 'boss.version']);
  const isCurrent = useIsCurrent();
  // As in the BOSS window, those that are old may not be true any more.
  const getCurrent = (name: keyof typeof keywords) =>
    isCurrent(keywords[name]) ? keywords[name] : undefined;

  const version = getString(getCurrent('boss.version'));
  const { commands, errors } = getCalibrations(options, version);
  const error = Object.values(errors).at(0);

  const getInput = (
    name: NumericOption,
    label: string,
    unit?: string,
    disabled = false
  ) => (
    <TextField
      label={label}
      value={options[name]}
      disabled={disabled}
      error={!disabled && errors[name] !== undefined}
      onChange={({ target }) =>
        setOptions({ ...options, [name]: target.value })
      }
      slotProps={{
        htmlInput: { autoComplete: 'off' },
        input: unit
          ? {
              endAdornment: (
                <InputAdornment position='end'>{unit}</InputAdornment>
              ),
            }
          : undefined,
      }}
    />
  );
  const getCheckbox = (name: 'hartmann' | 'arc', label: string) => (
    <FormControlLabel
      label={label}
      control={
        <Checkbox
          size='small'
          checked={options[name]}
          onChange={(_, checked) => setOptions({ ...options, [name]: checked })}
        />
      }
      slotProps={{ typography: { variant: 'body2', noWrap: true } }}
      sx={{ m: 0 }}
    />
  );

  return (
    <SequenceWindow
      title={TITLE}
      commands={commands}
      problem={getExposeProblem(getCurrent('boss.exposureState'), version)}
      cleanup={{
        warning: 'The lamps may be on.',
        label: 'Turn off lamps',
        commands: LAMPS_OFF,
      }}
    >
      <Panel title='Exposures' note='Zero to skip'>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            columnGap: 1,
            rowGap: 1.25,
          }}
        >
          {getInput('biases', 'Biases')}
          {getInput('darkTime', 'Dark', 's')}
          {getInput('flats', 'Flats')}
          {getInput('flatTime', 'Flat time', 's')}
          {getInput(
            'warmUp',
            'Lamp warm-up',
            's',
            !options.hartmann && !options.arc
          )}
          <Stack
            direction='row'
            spacing={2}
            sx={{
              gridColumn: 'span 3',
              // Next to the input, and not its label.
              alignSelf: 'end',
              alignItems: 'center',
              height: 34,
              pl: 0.5,
            }}
          >
            {getCheckbox('hartmann', 'Hartmanns')}
            {getCheckbox('arc', 'Arc')}
          </Stack>
        </Box>
        {error && (
          <Typography variant='body2' color='error' sx={{ pt: 1 }}>
            {error}
          </Typography>
        )}
      </Panel>
    </SequenceWindow>
  );
}

/** Takes calibrations with BOSS at APO, and focuses it with the Hartmanns. */
export default function BossCalibrations() {
  return (
    <ObservatoryWindow title={TITLE} observatory='APO'>
      <Calibrations />
    </ObservatoryWindow>
  );
}
