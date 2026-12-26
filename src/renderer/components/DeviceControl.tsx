/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: DeviceControl.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Stack, Typography } from '@mui/material';
import React from 'react';
import { useFeedback, useIsExposing } from 'renderer/hooks';
import type { CommandState } from 'renderer/hooks/CommandRunner';
import type { IsExposingOptions } from 'renderer/hooks/isExposing';
import CommandButton from './CommandButton';
import type { Tone } from './tones';
import ToneSwatch, { getTextColor } from './ToneSwatch';

export interface DeviceChoice {
  text: string;
  /** What the button does, for its tooltip. */
  label: string;
  command: string;
  /** Whether it is the last thing that was commanded or, if not known, the state. */
  isSelected: boolean;
  /** Why it cannot be done now, if so. It disables the button and is its tooltip. */
  blockedReason?: string;
}

interface DeviceControlProps {
  name: string;
  tone: Tone;
  text: string;
  /** If the device has several parts. */
  tones?: readonly Tone[];
  choices: readonly DeviceChoice[];
  nameWidth?: number;
  /** The spectrographs whose exposures can be ruined. By default, both. */
  camera?: IsExposingOptions['camera'];
  disabled?: boolean;
  onRunningChange?: (isRunning: boolean) => void;
}

/**
 * The state of a device, with a button for each thing that it can do. It asks for
 * confirmation if a spectrograph is exposing.
 */
export default function DeviceControl(props: DeviceControlProps) {
  const { name, tone, text, tones, choices, nameWidth = 74 } = props;
  const { camera, disabled = false, onRunningChange } = props;
  const { confirm } = useFeedback();
  const isExposing = useIsExposing({ camera });
  // Only one at the same time, since all of them change the same device.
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

  const handleStateChange = (command: string, state: CommandState) => {
    if (state === 'running') {
      setRunning(command);
      onRunningChange?.(true);
    } else if (running === command) {
      setRunning(null);
      onRunningChange?.(false);
    }
  };

  return (
    <Stack
      direction='row'
      spacing={1.25}
      sx={{ alignItems: 'center', minHeight: 34 }}
    >
      <Typography
        variant='body2'
        noWrap
        sx={{ width: nameWidth, flexShrink: 0 }}
      >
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
        {choices.map(
          ({ text: choice, label, command, isSelected, blockedReason }) => (
            <CommandButton
              key={command}
              size='small'
              command={command}
              before={() => ask(label)}
              tooltip={blockedReason ?? label}
              aria-label={label}
              aria-pressed={isSelected}
              // The one that is running can be cancelled.
              disabled={
                running === null
                  ? disabled || blockedReason !== undefined
                  : running !== command
              }
              onStateChange={(state) => handleStateChange(command, state)}
              sx={{
                minWidth: 48,
                bgcolor: isSelected ? 'action.selected' : undefined,
              }}
            >
              {choice}
            </CommandButton>
          )
        )}
      </Stack>
    </Stack>
  );
}
