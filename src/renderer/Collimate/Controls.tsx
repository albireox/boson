/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Controls.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Alert, Box, Button, MenuItem, Stack, TextField } from '@mui/material';
import React from 'react';
import type { Keyword } from 'renderer/api';
import { CommandButton, CommandText } from 'renderer/components';
import { useIsCurrent } from 'renderer/hooks';
import { getRotatorPosition, isSlewing } from './values';
import {
  getComaFreeCommands,
  getExposeCommands,
  isValidExposureTime,
  isValidNumber,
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
  isValid?: (value: string) => boolean;
}

function Field(props: FieldProps) {
  const {
    label,
    value,
    onChange,
    width = 100,
    isValid = isValidNumber,
  } = props;
  return (
    <TextField
      label={label}
      value={value}
      error={!isValid(value)}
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
  const isCurrent = useIsCurrent();

  const [az, setAz] = React.useState('180');
  const [alt, setAlt] = React.useState('70');
  const [minMag, setMinMag] = React.useState('7');
  const [maxMag, setMaxMag] = React.useState('11');
  const [gfaAng, setGfaAng] = React.useState('0');
  const [expTime, setExpTime] = React.useState('10');
  const [mirror, setMirror] = React.useState<Mirror>('M1');
  const [translation, setTranslation] = React.useState('30');

  // The slew that is running, since the form can change in the meantime.
  const [sentSlew, setSentSlew] = React.useState<string | null>(null);

  const slewing = isCurrent(axisCmdState) && isSlewing(axisCmdState);
  const slewCommand = getSlewCommand(az, alt, minMag, maxMag);
  // The rotation depends on it, so it cannot be one from before the last connection.
  const rotPos = isCurrent(axePos) ? getRotatorPosition(axePos) : undefined;
  const exposeCommands =
    rotPos === undefined ? [] : getExposeCommands(rotPos, gfaAng, expTime);
  const offsetCommands = getComaFreeCommands(mirror, gfaAng, translation);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Row>
        <Field label='Az (°)' value={az} onChange={setAz} />
        <Field label='Alt (°)' value={alt} onChange={setAlt} />
        <Field label='Min (mag)' value={minMag} onChange={setMinMag} />
        <Field label='Max (mag)' value={maxMag} onChange={setMaxMag} />
        <CommandButton
          command={() => sentSlew ?? slewCommand ?? ''}
          // Not while it is running, since the button also cancels it.
          disabled={!slewCommand && !sentSlew && !slewing}
          before={() => {
            if (!slewCommand) return null;
            setSentSlew(slewCommand);
            return true;
          }}
          isRunning={slewing}
          onStateChange={(state) => {
            if (state !== 'running') setSentSlew(null);
          }}
        >
          Slew
        </CommandButton>
      </Row>
      <CommandText
        label='Slew command'
        command={sentSlew ?? slewCommand}
        placeholder='Write the position to see the command'
      />
      <Row>
        <Field
          label='GFA2 ang (°)'
          value={gfaAng}
          onChange={setGfaAng}
          width={130}
        />
        <Field
          label='Exposure time (s)'
          value={expTime}
          onChange={setExpTime}
          width={130}
          isValid={isValidExposureTime}
        />
        <Button
          disabled={exposeCommands.length === 0}
          onClick={() => expose.run(exposeCommands)}
          loading={expose.running}
          loadingPosition='end'
          endIcon={<span />}
        >
          Rotate and expose two
        </Button>
      </Row>
      <CommandText
        label='Rotate and expose commands'
        command={expose.sent ?? exposeCommands}
        placeholder={
          rotPos === undefined
            ? 'The current position of the rotator is not known'
            : 'Write the angle and exposure time to see the commands'
        }
      />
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
          disabled={offsetCommands.length === 0}
          onClick={() => offset.run(offsetCommands)}
          loading={offset.running}
          loadingPosition='end'
          endIcon={<span />}
        >
          Coma-free offset in the {gfaAng}° direction
        </Button>
      </Row>
      <CommandText
        label='Coma-free offset commands'
        command={offset.sent ?? offsetCommands}
        placeholder='Write the angle and translation to see the commands'
      />
      <Failure title='Coma-free offset' sequence={offset} />
    </Box>
  );
}
