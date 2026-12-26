/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ApogeeDomeFlat.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { CommandButton } from 'renderer/components';
import { useIsCurrent, useIsMacroRunning, useKeyword } from 'renderer/hooks';
import Section from './Section';
import StageButtons from './StageButtons';

export default function ApogeeDomeFlat({ locked }: { locked: boolean }) {
  const isRunning = useIsMacroRunning('apogee_dome_flat');
  const current = useIsCurrent()(useKeyword('hal.running_macros'));

  return (
    <Section
      title='APOGEE dome flat'
      color='warning'
      running={isRunning && current}
      locked={locked}
      // The command does not take stages, so they cannot be selected.
      controls={<StageButtons macro='apogee_dome_flat' />}
      actions={
        <CommandButton
          command='hal calibrations apogee-dome-flat'
          abortCommand='hal calibrations apogee-dome-flat --stop'
          isRunning={isRunning}
          runningText='Stop'
          runningColor='error'
        >
          Run
        </CommandButton>
      }
    />
  );
}
