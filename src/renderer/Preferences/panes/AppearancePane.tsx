/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: AppearancePane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { useTheme } from '@mui/material';
import { SegmentedControl, StatusBadge } from 'renderer/components';
import { useStore } from 'renderer/hooks';
import Pane from '../components/Pane';
import { Section, SettingList, SettingRow } from '../components/Section';
import ThemePicker from '../components/ThemePicker';

const MODES = { light: 'Light', dark: 'Dark', system: 'System' };

export default function AppearancePane() {
  const [mode, setMode] = useStore<string>('interface.mode');
  const currentMode = useTheme().palette.mode;
  // Otherwise it would not be clear why choosing a theme for the other mode does nothing.
  const badge = <StatusBadge text='In use' />;

  return (
    <Pane title='Appearance'>
      <Section title='Mode'>
        <SettingList>
          <SettingRow
            title='Theme mode'
            description='System uses the same mode as the operating system. Each mode has its own theme.'
          >
            <SegmentedControl
              label='Theme mode'
              options={MODES}
              value={mode}
              onChange={setMode}
            />
          </SettingRow>
        </SettingList>
      </Section>
      <Section title='Light theme' action={currentMode === 'light' && badge}>
        <ThemePicker label='Light theme' mode='light' />
      </Section>
      <Section title='Dark theme' action={currentMode === 'dark' && badge}>
        <ThemePicker label='Dark theme' mode='dark' />
      </Section>
    </Pane>
  );
}
