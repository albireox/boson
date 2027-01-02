/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: GuiderPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { useStore } from 'renderer/hooks';
import type { Limits } from 'renderer/guiderStatus';
import BooleanOption from 'renderer/Preferences/components/BooleanOption';
import MenuOption from 'renderer/Preferences/components/MenuOption';
import NumberOption from 'renderer/Preferences/components/NumberOption';
import Pane from 'renderer/Preferences/components/Pane';
import {
  Section,
  SettingList,
  SettingRow,
} from 'renderer/Preferences/components/Section';
import TextInput from 'renderer/Preferences/components/TextInput';

interface LimitOptionsProps {
  /** The key in `guider.limits`. */
  name: 'rms' | 'fwhm';
  title: string;
}

/** The warning cannot be larger than the error. */
function LimitOptions({ name, title }: LimitOptionsProps) {
  const param = `guider.limits.${name}`;
  const [{ warning, error }] = useStore<Limits>(param);

  return (
    <>
      <NumberOption
        title={`${title} warning`}
        description='In green below this value, and in yellow from it.'
        param={`${param}.warning`}
        unit='″'
        min={0.01}
        max={error}
      />
      <NumberOption
        title={`${title} error`}
        description='In red above this value.'
        param={`${param}.error`}
        unit='″'
        min={warning}
      />
    </>
  );
}

export default function GuiderPane() {
  return (
    <Pane title='Guider'>
      <Section title='Exposures'>
        <SettingList>
          <NumberOption
            title='Default exposure time'
            description='Until a different one is written in the guider window.'
            param='guider.exposureTime'
            unit='s'
            min={0.1}
          />
        </SettingList>
      </Section>
      <Section title='Limits'>
        <SettingList>
          <LimitOptions name='rms' title='Guide RMS' />
          <LimitOptions name='fwhm' title='FWHM' />
          <BooleanOption
            title='Show the limits in the guide monitor'
            description='Only those of the guide RMS. Also in the guide monitor window.'
            param='guider.showRmsLimits'
          />
        </SettingList>
      </Section>
      <Section title='Focus plot'>
        <SettingList>
          <MenuOption
            title='Units of the offsets'
            description='Those of the secondary are the ones in the guider. Also in the focus plot window.'
            option='focusPlot.units'
            values={['secondary', 'focalPlane']}
            labels={['Secondary', 'Focal plane']}
          />
          {['APO', 'LCO'].map((observatory) => (
            <NumberOption
              key={observatory}
              title={`Focus sensitivity at ${observatory}`}
              description='How much the focal plane moves for each micron of the secondary. It must be focus_sensitivity in the configuration of cherno.'
              param={`focusPlot.sensitivity.${observatory}`}
              min={0.1}
            />
          ))}
        </SettingList>
      </Section>
      <Section title='Images'>
        <SettingList>
          <SettingRow
            title='Path to xpaset'
            description='The program used to open the images in DS9.'
          >
            <TextInput ariaLabel='Path to xpaset' param='guider.xpaset' />
          </SettingRow>
        </SettingList>
      </Section>
    </Pane>
  );
}
