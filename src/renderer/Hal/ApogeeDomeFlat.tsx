/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ApogeeDomeFlat.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Stack } from '@mui/material';
import { CommandButton } from 'renderer/components';
import { useIsMacroRunning } from 'renderer/hooks';
import MacroSection from './MacroSection';
import MacroStepper from './MacroStepper';
import StageSelect from './StageSelect';
import useStageSelection from './useStageSelection';

export default function ApogeeDomeFlat({ locked }: { locked: boolean }) {
  const isRunning = useIsMacroRunning('apogee_dome_flat');
  // The command does not take stages.
  const selection = useStageSelection('apogee_dome_flat', isRunning);

  return (
    <MacroSection
      title='APOGEE dome flat'
      color='warning'
      locked={locked}
      actions={
        <CommandButton
          command='hal calibrations apogee-dome-flat'
          abortCommand='hal calibrations apogee-dome-flat --stop'
          isRunning={isRunning}
        >
          Run
        </CommandButton>
      }
    >
      <Stack spacing={1.25} sx={{ alignItems: 'flex-start' }}>
        <StageSelect
          macro='apogee_dome_flat'
          selected={selection.stages}
          onChange={selection.select}
          disabled={isRunning}
        />
        <MacroStepper macro='apogee_dome_flat' />
      </Stack>
    </MacroSection>
  );
}
