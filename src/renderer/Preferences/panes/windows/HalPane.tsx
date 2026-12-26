/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: HalPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import BooleanOption from 'renderer/Preferences/components/BooleanOption';
import NumberOption from 'renderer/Preferences/components/NumberOption';
import Pane from 'renderer/Preferences/components/Pane';
import { Section, SettingList } from 'renderer/Preferences/components/Section';

export default function HalPane() {
  return (
    <Pane title='HAL'>
      <Section title='Macros'>
        <SettingList>
          <BooleanOption
            title='Allow goto-field auto mode'
            description='Enable the auto mode of the goto-field macro.'
            param='hal.allowGotoFieldAutoMode'
          />
          <BooleanOption
            title='Sync selected stages'
            description='Select the stages with which each macro was run the last time.'
            param='hal.syncStages'
          />
        </SettingList>
      </Section>
      <Section title='Default values'>
        <SettingList>
          <NumberOption
            title='BOSS exposure time'
            description='Of the expose macro. Not used in auto mode, in which HAL sets the times.'
            param='hal.bossExposureTime'
            unit='s'
            min={1}
          />
          <NumberOption
            title='APOGEE reads'
            description='Of the expose macro, if only APOGEE is selected.'
            param='hal.apogeeReads'
            min={1}
            isInteger
          />
          <NumberOption
            title='Preload time'
            description='How long before the end of the exposures the auto pilot preloads the next design.'
            param='hal.autoPilotPreload'
            unit='s'
            min={0}
            isInteger
          />
        </SettingList>
      </Section>
      <Section title='Appearance'>
        <SettingList>
          <BooleanOption
            title='Use colours'
            description='Use a different background for each macro.'
            param='hal.useColours'
          />
        </SettingList>
      </Section>
    </Pane>
  );
}
