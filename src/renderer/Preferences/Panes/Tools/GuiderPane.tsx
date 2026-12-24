/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: GuiderPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import MenuOption from 'renderer/Preferences/Components/MenuOption';
import Pane from 'renderer/Preferences/Components/Pane';
import {
  Section,
  SettingList,
  SettingRow,
} from 'renderer/Preferences/Components/Section';
import TextInput from 'renderer/Preferences/Components/TextInput';

export default function GuiderPane() {
  return (
    <Pane title='Guider'>
      <Section title='Images'>
        <SettingList>
          <SettingRow
            title='Path to xpaset'
            description='The program used to open the images in DS9.'
          >
            <TextInput ariaLabel='Path to xpaset' param='guider.xpaset' />
          </SettingRow>
          <MenuOption
            title='Refresh time'
            description='Reload the guider window periodically to free memory.'
            option='guider.refreshInterval'
            values={[10, 20, 30, 60]}
            labels={['10 minutes', '20 minutes', '30 minutes', '60 minutes']}
          />
        </SettingList>
      </Section>
    </Pane>
  );
}
