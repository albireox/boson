/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: GotoField.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Stack } from '@mui/material';
import React from 'react';
import { CommandButton } from 'renderer/components';
import {
  useFeedback,
  useIsExposing,
  useIsMacroRunning,
  useKeyword,
  useStore,
} from 'renderer/hooks';
import { getGotoFieldCommand } from './commands';
import { Field, Option } from './Fields';
import MacroSection from './MacroSection';
import MacroStepper from './MacroStepper';
import StageSelect from './StageSelect';
import useStageSelection from './useStageSelection';

export default function GotoField({ locked }: { locked: boolean }) {
  const [autoMode] = useStore<boolean>('hal.allowGotoFieldAutoMode');

  const [guiderTime, setGuiderTime] = React.useState('');
  const [fixedAltAz, setFixedAltAz] = React.useState(false);
  const [hartmann, setHartmann] = React.useState(false);
  const [keepOffsets, setKeepOffsets] = React.useState(true);

  const isRunning = useIsMacroRunning('goto_field');
  const isExposing = useIsExposing();
  const configuration = useKeyword('jaeger.configuration_loaded');
  const selection = useStageSelection('goto_field', isRunning, autoMode);
  const { confirm, showError } = useFeedback();

  const command = getGotoFieldCommand({
    stages: selection.stages,
    guiderTime,
    fixedAltAz,
    keepOffsets,
    hartmann,
  });

  const ask = (message: string) =>
    confirm({
      title: 'Confirm go to field',
      message,
      accept: 'Yes',
      cancel: 'No',
    });

  const checkConfiguration = async () => {
    if (!configuration) {
      showError('Please, load a design first.');
      return false;
    }
    if (
      isExposing &&
      !(await ask(
        'One or more exposures are currently running. Are you sure you want to go to field?'
      ))
    ) {
      return null;
    }
    if (
      configuration.values[9] &&
      !(await ask(
        'The configuration loaded has been cloned from a previous configuration. Are you sure that you want to go to field?'
      ))
    ) {
      return null;
    }
    return true;
  };

  return (
    <MacroSection
      title='Goto field'
      color='error'
      locked={locked}
      actions={
        <CommandButton
          command={command}
          abortCommand='hal goto-field --stop'
          before={checkConfiguration}
          isRunning={isRunning}
        >
          Run
        </CommandButton>
      }
    >
      <Stack spacing={1.25}>
        <Stack
          direction='row'
          useFlexGap
          spacing={1.5}
          sx={{ flexWrap: 'wrap', alignItems: 'flex-end' }}
        >
          <StageSelect
            macro='goto_field'
            selected={selection.stages}
            onChange={selection.select}
            autoMode={autoMode}
            disabled={isRunning}
          />
          <Field
            label='Guider exp (s)'
            value={guiderTime}
            onChange={setGuiderTime}
            width={120}
          />
          {autoMode ? (
            <Option
              label='Hartmann'
              checked={hartmann}
              onChange={setHartmann}
            />
          ) : (
            <Option
              label='Fix alt/az'
              checked={fixedAltAz}
              onChange={setFixedAltAz}
            />
          )}
          <Option
            label='Offsets'
            checked={keepOffsets}
            onChange={setKeepOffsets}
          />
        </Stack>
        <MacroStepper macro='goto_field' />
      </Stack>
    </MacroSection>
  );
}
