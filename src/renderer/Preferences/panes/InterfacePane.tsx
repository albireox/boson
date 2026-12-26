/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-14
 *  @Filename: InterfacePane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button } from '@mui/material';
import { store } from 'renderer/api';
import { SegmentedControl } from 'renderer/components';
import { useStore } from 'renderer/hooks';
import BooleanOption from '../components/BooleanOption';
import Pane from '../components/Pane';
import { Section, SettingList, SettingRow } from '../components/Section';

const MODES = { light: 'Light', dark: 'Dark', system: 'System' };
const RA_UNITS = { hours: 'Hours', degrees: 'Degrees' };
const ANGLE_STYLES = { sexagesimal: 'Sexagesimal', decimal: 'Decimal' };

function Appearance() {
  const [mode, setMode] = useStore<string>('interface.mode');

  return (
    <Section title='Appearance'>
      <SettingList>
        <SettingRow
          title='Theme mode'
          description='System uses the same mode as the operating system.'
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
  );
}

function Coordinates() {
  const [raUnits, setRaUnits] = useStore<string>('interface.raUnits');
  const [style, setStyle] = useStore<string>('interface.angleStyle');

  return (
    <Section title='Coordinates'>
      <SettingList>
        <SettingRow
          title='Right ascension'
          description='Units used to show it. Does not change how the values that you write are read.'
        >
          <SegmentedControl
            label='Right ascension'
            options={RA_UNITS}
            value={raUnits}
            onChange={setRaUnits}
          />
        </SettingRow>
        <SettingRow
          title='Format'
          description='For the coordinates and offsets of the telescope. The hour angle and sidereal time are always sexagesimal.'
        >
          <SegmentedControl
            label='Coordinate format'
            options={ANGLE_STYLES}
            value={style}
            onChange={setStyle}
          />
        </SettingRow>
      </SettingList>
    </Section>
  );
}

function WindowManagement() {
  const [saveOnlyOnRequest] = useStore<boolean>('interface.saveOnlyOnRequest');

  return (
    <Section title='Window management'>
      <SettingList>
        <BooleanOption
          title='Save window positions'
          description='Remembers open windows, dimensions, and positions.'
          param='interface.saveWindows'
          disabled={saveOnlyOnRequest}
        />
        <BooleanOption
          title='Save only when requested'
          description='Windows will be saved only when manually requested.'
          param='interface.saveOnlyOnRequest'
        />
        <SettingRow
          title='Delete window positions'
          description='Removes all saved window positions.'
        >
          <Button color='error' onClick={() => store.delete('windows')}>
            Delete
          </Button>
        </SettingRow>
      </SettingList>
    </Section>
  );
}

export default function InterfacePane() {
  return (
    <Pane title='Interface'>
      <Appearance />
      <Coordinates />
      <WindowManagement />
    </Pane>
  );
}
