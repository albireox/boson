/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Controls.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Alert, Box, Button, MenuItem, Stack, TextField } from '@mui/material';
import React from 'react';
import type { Keyword } from 'renderer/api';
import { CommandButton } from 'renderer/components';
import { useFeedback, useObservatory } from 'renderer/hooks';
import { getRotatorPosition, isSlewing } from './values';
import {
  getComaFreeCommands,
  getExposeCommands,
  mayBeOffset,
  type Mirror,
  getSlewCommand,
} from './commands';
import type { Sequence } from './useSequence';

interface FieldProps {
  label: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  width?: number;
}

function Field({ label, value, onChange, width = 100 }: FieldProps) {
  return (
    <TextField
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      sx={{ width }}
    />
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <Stack
      direction='row'
      useFlexGap
      sx={{ flexWrap: 'wrap', alignItems: 'flex-end', gap: 1 }}
    >
      {children}
    </Stack>
  );
}

function Failure({ title, sequence }: { title: string; sequence: Sequence }) {
  const { failure, dismiss } = sequence;
  if (!failure) return null;

  return (
    <Alert severity='error' onClose={dismiss}>
      {title} stopped because &quot;{failure.command}&quot; failed
      {failure.error ? `: ${failure.error}` : ''}.{' '}
      {failure.notSent.length > 0 &&
        `Not sent: ${failure.notSent.map((c) => `"${c}"`).join(', ')}. `}
      {mayBeOffset(failure) &&
        'The instrument offset may not be zero; check it before continuing.'}
    </Alert>
  );
}

interface ControlsProps {
  axePos: Keyword | undefined;
  axisCmdState: Keyword | undefined;
  expose: Sequence;
  offset: Sequence;
}

export default function Controls(props: ControlsProps) {
  const { axePos, axisCmdState, expose, offset } = props;
  const { showError } = useFeedback();
  const observatory = useObservatory();

  const [az, setAz] = React.useState('180');
  const [alt, setAlt] = React.useState('70');
  const [minMag, setMinMag] = React.useState('7');
  const [maxMag, setMaxMag] = React.useState('11');
  const [gfaAng, setGfaAng] = React.useState('0');
  const [expTime, setExpTime] = React.useState('10');
  const [mirror, setMirror] = React.useState<Mirror>('M1');
  const [translation, setTranslation] = React.useState('30');

  const handleExpose = () => {
    // The commands, and the limits of the rotator, are those of the telescope at APO.
    if (observatory === 'LCO') {
      showError('This sequence is not available at LCO. No command was sent.');
      return;
    }
    const rotPos = getRotatorPosition(axePos);
    if (rotPos === undefined) {
      showError('The rotator position is not known. No command was sent.');
      return;
    }
    expose.run(getExposeCommands(rotPos, gfaAng, expTime));
  };

  const handleOffset = () => {
    const commands = getComaFreeCommands(mirror, gfaAng, translation);
    if (commands.length > 0) offset.run(commands);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Row>
        <Field label='Az (deg)' value={az} onChange={setAz} />
        <Field label='Alt (deg)' value={alt} onChange={setAlt} />
        <Field label='Min (mag)' value={minMag} onChange={setMinMag} />
        <Field label='Max (mag)' value={maxMag} onChange={setMaxMag} />
        <CommandButton
          command={getSlewCommand(az, alt, minMag, maxMag)}
          isRunning={isSlewing(axisCmdState)}
        >
          Slew
        </CommandButton>
      </Row>
      <Row>
        <Field
          label='GFA2 ang (deg)'
          value={gfaAng}
          onChange={setGfaAng}
          width={130}
        />
        <Field label='Exptime (s)' value={expTime} onChange={setExpTime} />
        <Button
          onClick={handleExpose}
          loading={expose.running}
          loadingPosition='end'
          endIcon={<span />}
        >
          Rotate and expose two
        </Button>
      </Row>
      <Failure title='Rotate and expose' sequence={expose} />
      <Row>
        <TextField
          select
          label='Mirror'
          value={mirror}
          onChange={(event) => setMirror(event.target.value as Mirror)}
          sx={{ width: 100 }}
        >
          <MenuItem value='M1'>M1</MenuItem>
          <MenuItem value='M2'>M2</MenuItem>
        </TextField>
        <Field
          label={
            // In capitals μm would read as mm.
            <>
              Trans (
              <Box component='span' sx={{ textTransform: 'none' }}>
                μm
              </Box>
              )
            </>
          }
          value={translation}
          onChange={setTranslation}
        />
        <Button
          onClick={handleOffset}
          loading={offset.running}
          loadingPosition='end'
          endIcon={<span />}
        >
          Coma-free offset in {gfaAng} deg direction
        </Button>
      </Row>
      <Failure title='Coma-free offset' sequence={offset} />
    </Box>
  );
}
