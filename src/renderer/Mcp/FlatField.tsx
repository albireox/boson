/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FlatField.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import { DeviceControl, Panel } from 'renderer/components';
import type { Interlocks } from 'renderer/plc';
import { getLampCommand, getPetalsCommand } from './commands';
import {
  describePetals,
  getPetalsBlockedReason,
  getPetalsTone,
  type Lamp,
  type PetalState,
} from './status';

interface FlatFieldProps {
  petals: readonly PetalState[];
  isCommandedOpen: boolean | undefined;
  lamps: readonly Lamp[];
  interlocks: Interlocks;
}

/** The controls of the petals and the lamps. */
export default function FlatField(props: FlatFieldProps) {
  const { petals, isCommandedOpen, lamps, interlocks } = props;

  return (
    <Panel title='Flat field' fill>
      {/* As tall as the diagram at its side. */}
      <Stack sx={{ height: '100%', justifyContent: 'space-between' }}>
        <DeviceControl
          name='Petals'
          tone={getPetalsTone(petals, isCommandedOpen)}
          text={describePetals(petals)}
          choices={[
            {
              text: 'Open',
              label: 'Open the petals',
              command: getPetalsCommand(true),
              isSelected: isCommandedOpen === true,
              blockedReason: getPetalsBlockedReason(petals, interlocks),
            },
            {
              text: 'Close',
              label: 'Close the petals',
              command: getPetalsCommand(false),
              isSelected: isCommandedOpen === false,
            },
          ]}
        />
        <Box sx={{ borderTop: 1, borderColor: 'divider', my: 0.75 }} />
        {lamps.map((lamp) => (
          <DeviceControl
            key={lamp.id}
            name={lamp.name}
            tone={lamp.tone}
            tones={lamp.isMeasured ? lamp.tones : undefined}
            text={lamp.text}
            choices={[true, false].map((on) => ({
              text: on ? 'On' : 'Off',
              label: `Turn ${on ? 'on' : 'off'} the ${lamp.name.replace('Flat', 'flat').replace(/^(Neon|White)$/, (name) => name.toLowerCase())} lamps`,
              command: getLampCommand(lamp.id, on),
              isSelected: lamp.isCommandedOn === on,
            }))}
          />
        ))}
        <Typography variant='body2' color='textSecondary' sx={{ pt: 0.5 }}>
          The UV and white lamps do not have sensors. Their state is what was
          commanded.
        </Typography>
      </Stack>
    </Panel>
  );
}
