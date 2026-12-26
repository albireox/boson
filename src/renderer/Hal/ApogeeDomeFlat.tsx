/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ApogeeDomeFlat.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { CommandButton } from 'renderer/components';
import { useIsMacroRunning } from 'renderer/hooks';
import Section from './Section';
import StageButtons from './StageButtons';

export default function ApogeeDomeFlat({ locked }: { locked: boolean }) {
  const isRunning = useIsMacroRunning('apogee_dome_flat');

  return (
    <Section
      title='APOGEE dome flat'
      color='warning'
      locked={locked}
      // The command does not take stages, so they cannot be selected.
      controls={<StageButtons macro='apogee_dome_flat' />}
      actions={
        <CommandButton
          command='hal calibrations apogee-dome-flat'
          abortCommand='hal calibrations apogee-dome-flat --stop'
          isRunning={isRunning}
          runningText='Stop'
        >
          Run
        </CommandButton>
      }
    />
  );
}
