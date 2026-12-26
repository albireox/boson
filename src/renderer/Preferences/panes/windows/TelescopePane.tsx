/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: TelescopePane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { SegmentedControl } from 'renderer/components';
import { useStore } from 'renderer/hooks';
import { INCREMENTS } from 'renderer/MirrorStatus/focus';
import BooleanOption from 'renderer/Preferences/components/BooleanOption';
import MenuOption from 'renderer/Preferences/components/MenuOption';
import Pane from 'renderer/Preferences/components/Pane';
import {
  Section,
  SettingList,
  SettingRow,
} from 'renderer/Preferences/components/Section';

const RA_UNITS = { hours: 'Hours', degrees: 'Degrees' };
const ANGLE_STYLES = { sexagesimal: 'Sexagesimal', decimal: 'Decimal' };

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

export default function TelescopePane() {
  return (
    <Pane title='Telescope'>
      <Coordinates />
      <Section title='Secondary focus'>
        <SettingList>
          <MenuOption
            title='Default increment'
            description='Of the buttons to change the focus in the mirror status window.'
            option='tcc.focusIncrement'
            values={INCREMENTS}
            labels={INCREMENTS.map((value) => `${value} μm`)}
          />
          <BooleanOption
            title='Ask before changing the focus'
            description='Only if a spectrograph is exposing or the guider is running.'
            param='tcc.confirmFocus'
          />
        </SettingList>
      </Section>
    </Pane>
  );
}
