/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: ApogeeDark.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { getExposureText } from 'renderer/Apogee/status';
import SequenceWindow from 'renderer/scripts/CommandSequence';
import { Field, Panel, Value } from 'renderer/components';
import { getGang } from 'renderer/gangStatus';
import { useIsCurrent, useKeywords, useObservatory } from 'renderer/hooks';
import { CLEANUP_COMMANDS, getDarkCommands } from './commands';

/** Takes a short dark, to check that APOGEE works. */
export default function ApogeeDark() {
  const observatory = useObservatory();
  const isCurrent = useIsCurrent();
  const keywords = useKeywords(['apogee.exposureState', 'mcp.apogeeGang']);
  const exposure = keywords['apogee.exposureState'];
  const gangKeyword = keywords['mcp.apogeeGang'];
  const gang = getGang(gangKeyword);

  return (
    <SequenceWindow
      title='APOGEE short dark'
      commands={getDarkCommands(observatory)}
      cleanup={{
        warning: 'The shutter of the calibration box may be open.',
        label: 'Close shutter',
        commands: CLEANUP_COMMANDS,
      }}
    >
      <Panel title='APOGEE'>
        <Field label='Exposure'>
          <Value current={isCurrent(exposure)}>
            {getExposureText(exposure?.values)}
          </Value>
        </Field>
        {observatory !== 'LCO' && (
          <Field label='Gang connector'>
            <Value current={isCurrent(gangKeyword)} severity={gang.severity}>
              {gang.text}
            </Value>
          </Field>
        )}
      </Panel>
    </SequenceWindow>
  );
}
