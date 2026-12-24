/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-12-09
 *  @Filename: LogWindowPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import BooleanOption from 'renderer/Preferences/Components/BooleanOption';
import MenuOption from 'renderer/Preferences/Components/MenuOption';
import Pane from 'renderer/Preferences/Components/Pane';
import { Section, SettingList } from 'renderer/Preferences/Components/Section';

export default function LogWindowPane() {
  return (
    <Pane title='Log window'>
      <Section title='Messages'>
        <SettingList>
          <MenuOption
            title='Number of lines'
            description='Keep this many lines in the log window. Requires an app restart.'
            option='log.maxMessages'
            values={[10000, 50000, 100000, 500000]}
          />
          <MenuOption
            title='Highlight new commands'
            description='Which commands to highlight when they start or finish.'
            option='log.highlightCommands'
            values={['mine', 'all', 'none']}
            labels={['Only mine', 'All', 'None']}
          />
          <BooleanOption
            title='Show internal messages'
            description='Show messages from commands that the actors send internally.'
            param='log.showInternal'
          />
        </SettingList>
      </Section>
      <Section title='Window'>
        <SettingList>
          <BooleanOption
            title='Wrap lines'
            description='Wrap long lines and disable horizontal scrolling.'
            param='log.wrap'
          />
          <BooleanOption
            title='Save state'
            description='Store the state of each log window when it closes.'
            param='log.saveState'
          />
        </SettingList>
      </Section>
    </Pane>
  );
}
