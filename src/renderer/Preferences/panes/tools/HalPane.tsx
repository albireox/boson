/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: HalPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import BooleanOption from 'renderer/Preferences/components/BooleanOption';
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
