/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Options.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import React from 'react';
import { CommandButton, Panel } from 'renderer/components';
import Input from './Input';
import type { System } from './systems';
import {
  describeOptions,
  getAvailable,
  KEEP,
  type KeepName,
  type NumericField,
  RETURN_COMMAND,
  type Slew,
  type Target,
  type Wrap,
  WRAPS,
} from './target';
import useWarnings from './useWarnings';

interface OptionsProps {
  target: Target;
  system: System;
  errors: Slew['errors'];
  onChange: (change: Partial<Target>) => void;
}

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Box role='group' aria-label={title}>
      <Typography variant='body2' component='div' sx={{ pb: 0.75 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

const ROW = {
  display: 'grid',
  gap: 1,
  alignItems: 'start',
} as const;

/** What is not needed in most of the slews. Only for the TCC at APO. */
export default function Options(props: OptionsProps) {
  const { target, system, errors, onChange } = props;
  const [expanded, setExpanded] = React.useState(false);
  const askWarnings = useWarnings();
  const available = getAvailable(target, 'APO');
  const descriptions = describeOptions(target, 'APO');

  const getProps = (field: NumericField) => ({
    value: target[field],
    error: errors[field],
    onChange: (value: string) => onChange({ [field]: value }),
  });

  return (
    <Panel
      title='Slew options'
      note={
        // So that they are not forgotten if the panel is closed.
        descriptions.length > 0 && (
          <Box component='span' sx={{ color: 'warning.main' }}>
            {descriptions.join(' · ')}
          </Box>
        )
      }
      expanded={expanded}
      onToggle={() => setExpanded(!expanded)}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)',
          columnGap: 4,
          rowGap: 1.5,
          alignItems: 'start',
        }}
      >
        <Group title='Keep the offsets'>
          <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap' }}>
            {(Object.keys(KEEP) as KeepName[]).map((name) => (
              <FormControlLabel
                key={name}
                label={KEEP[name]}
                control={
                  <Checkbox
                    size='small'
                    checked={target.keep[name]}
                    onChange={(_, checked) =>
                      onChange({ keep: { ...target.keep, [name]: checked } })
                    }
                  />
                }
              />
            ))}
          </Stack>
        </Group>
        {(available.azWrap || available.rotWrap) && (
          <Group title='Wrap of the axes'>
            <Box sx={{ ...ROW, gridTemplateColumns: 'repeat(2, 1fr)' }}>
              {(['azWrap', 'rotWrap'] as const).map((name) => (
                <TextField
                  key={name}
                  select
                  label={name === 'azWrap' ? 'Azimuth' : 'Rotator'}
                  value={target[name]}
                  disabled={!available[name]}
                  onChange={(event) =>
                    onChange({ [name]: event.target.value as Wrap })
                  }
                >
                  {Object.entries(WRAPS).map(([value, text]) => (
                    <MenuItem key={value} value={value}>
                      {text}
                    </MenuItem>
                  ))}
                </TextField>
              ))}
            </Box>
          </Group>
        )}
        {available.motion && (
          <Group title='Motion of the object'>
            <Box sx={{ ...ROW, gridTemplateColumns: 'repeat(2, 1fr)' }}>
              <Input
                {...getProps('pm1')}
                label={`PM ${system.axes[0]}`}
                unit='mas/yr'
                title='It includes the cosine of the declination, as in Gaia'
              />
              <Input
                {...getProps('pm2')}
                label={`PM ${system.axes[1]}`}
                unit='mas/yr'
              />
              <Input {...getProps('parallax')} label='Parallax' unit='mas' />
              <Input
                {...getProps('velocity')}
                label='Radial vel.'
                unit='km/s'
                title='Positive if the object is receding'
              />
            </Box>
          </Group>
        )}
        {available.reference && (
          <Group title='Pointing error'>
            <FormControlLabel
              label='Slew first to a reference star near the target'
              control={
                <Checkbox
                  size='small'
                  checked={target.reference}
                  onChange={(_, reference) => onChange({ reference })}
                />
              }
            />
            {target.reference && (
              <Box
                sx={{
                  ...ROW,
                  gridTemplateColumns: '1fr 1fr auto',
                  alignItems: 'end',
                }}
              >
                <Input
                  {...getProps('minMag')}
                  label='Min. mag'
                  placeholder='3'
                />
                <Input
                  {...getProps('maxMag')}
                  label='Max. mag'
                  placeholder='7'
                />
                <CommandButton
                  command={RETURN_COMMAND}
                  before={() =>
                    askWarnings({
                      title: 'Go back to the target?',
                      accept: 'To target',
                      command: RETURN_COMMAND,
                    })
                  }
                  tooltip='Go back to the target after using the reference star'
                >
                  To target
                </CommandButton>
              </Box>
            )}
          </Group>
        )}
      </Box>
    </Panel>
  );
}
