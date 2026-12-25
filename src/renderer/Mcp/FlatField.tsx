/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FlatField.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import React from 'react';
import { CommandButton, Panel, ToneSwatch } from 'renderer/components';
import { getTextColor } from 'renderer/components/ToneSwatch';
import type { Tone } from 'renderer/components/tones';
import { useFeedback, useIsExposing } from 'renderer/hooks';
import { getDescription, type Interlocks } from 'renderer/plc';
import { getLampCommand, getPetalsCommand } from './commands';
import {
  describePetals,
  getPetalsTone,
  type Lamp,
  type PetalState,
} from './status';

interface Choice {
  text: string;
  /** What the button does, for its tooltip. */
  label: string;
  command: string;
  /** Whether it is the last thing that was commanded. */
  isSelected: boolean;
}

interface ControlProps {
  name: string;
  tone: Tone;
  text: string;
  tones?: readonly Tone[];
  choices: Choice[];
}

/** The state of a device, with a button for each thing that it can do. */
function Control({ name, tone, text, tones, choices }: ControlProps) {
  const { confirm } = useFeedback();
  const isExposing = useIsExposing();
  // Only one at the same time, since both change the same device.
  const [running, setRunning] = React.useState<string | null>(null);

  const ask = async (label: string) => {
    if (!isExposing) return true;
    const accepted = await confirm({
      title: `${label}?`,
      message: 'A spectrograph is exposing, and this can ruin the exposure.',
      accept: label,
    });
    return accepted || null;
  };

  return (
    <Stack
      direction='row'
      spacing={1.25}
      sx={{ alignItems: 'center', minHeight: 34 }}
    >
      <Typography variant='body2' noWrap sx={{ width: 74, flexShrink: 0 }}>
        {name}
      </Typography>
      <Stack
        direction='row'
        spacing={0.75}
        sx={{ flexGrow: 1, minWidth: 0, alignItems: 'center' }}
      >
        {(tones ?? [tone]).map((item, index) => (
          // They are always in the same order.
          <ToneSwatch key={index} tone={item} />
        ))}
        <Typography
          variant='value'
          sx={{ pl: 0.25, color: getTextColor(tone) }}
        >
          {text}
        </Typography>
      </Stack>
      <Stack direction='row' spacing={0.75}>
        {choices.map(({ text: choice, label, command, isSelected }) => (
          <CommandButton
            key={command}
            size='small'
            command={command}
            before={() => ask(label)}
            tooltip={label}
            aria-label={label}
            aria-pressed={isSelected}
            disabled={running !== null && running !== command}
            onStateChange={(state) =>
              setRunning((current) => {
                if (state === 'running') return command;
                return current === command ? null : current;
              })
            }
            sx={{
              minWidth: 48,
              bgcolor: isSelected ? 'action.selected' : undefined,
            }}
          >
            {choice}
          </CommandButton>
        ))}
      </Stack>
    </Stack>
  );
}

interface FlatFieldProps {
  petals: readonly PetalState[];
  isCommandedOpen: boolean | undefined;
  lamps: readonly Lamp[];
  interlocks: Interlocks;
}

/** The controls of the petals and the lamps. */
export default function FlatField(props: FlatFieldProps) {
  const { petals, isCommandedOpen, lamps, interlocks } = props;
  const isForbidden =
    interlocks.getState('ff_screen_open_ok') === false &&
    !petals.includes('open');
  // The manual controls could also open them, but are not used.
  const causes = interlocks
    .getCauses('ff_screen_open_ok')
    .filter(({ name }) => name !== 'man_ff_scrn_opn_cmd');

  return (
    <Panel title='Flat field'>
      <Control
        name='Petals'
        tone={getPetalsTone(petals, isCommandedOpen)}
        text={describePetals(petals)}
        choices={[
          {
            text: 'Open',
            label: 'Open the petals',
            command: getPetalsCommand(true),
            isSelected: isCommandedOpen === true,
          },
          {
            text: 'Close',
            label: 'Close the petals',
            command: getPetalsCommand(false),
            isSelected: isCommandedOpen === false,
          },
        ]}
      />
      {isForbidden && (
        <Typography
          role='status'
          variant='body2'
          sx={{ color: 'warning.main', pb: 0.75 }}
        >
          The interlocks do not allow opening the petals:{' '}
          {causes.map(({ name }) => getDescription(name) || name).join(', ')}
        </Typography>
      )}
      <Box sx={{ borderTop: 1, borderColor: 'divider', my: 0.75 }} />
      {lamps.map((lamp) => (
        <Control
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
    </Panel>
  );
}
