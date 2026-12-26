/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: InstrumentsPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import BooleanOption from 'renderer/Preferences/components/BooleanOption';
import MenuOption from 'renderer/Preferences/components/MenuOption';
import Pane from 'renderer/Preferences/components/Pane';
import { Section, SettingList } from 'renderer/Preferences/components/Section';

export default function InstrumentsPane() {
  return (
    <Pane title='Instruments'>
      <Section title='FPS'>
        <SettingList>
          <BooleanOption
            title='Animate the robots'
            description='Show where they should be while they move. Otherwise they only flash.'
            param='fps.animate'
          />
        </SettingList>
      </Section>
      <Section title='BOSS monitor'>
        <SettingList>
          <MenuOption
            title='Time range'
            description='How much time the plots show.'
            option='bossMonitor.minutes'
            values={[30, 60, 120, 240]}
            labels={['30 minutes', '1 hour', '2 hours', '4 hours']}
          />
        </SettingList>
      </Section>
    </Pane>
  );
}
