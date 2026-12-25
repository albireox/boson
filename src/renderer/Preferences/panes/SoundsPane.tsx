/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: SoundsPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, MenuItem, Select, Stack } from '@mui/material';
import { Play } from 'lucide-react';
import React from 'react';
import { addSound, listSounds, playSound } from 'renderer/api';
import { HeaderIconButton, SegmentedControl } from 'renderer/components';
import { useFeedback, useStore } from 'renderer/hooks';
import BooleanOption from '../components/BooleanOption';
import Pane from '../components/Pane';
import { Section, SettingList, SettingRow } from '../components/Section';

const MODES = { on: 'All', minimal: 'Errors', off: 'None' };

/** The keys of `audio.sounds` in the configuration. */
const EVENTS = {
  error: 'Command failed',
  error_serious: 'New alert',
  axis_slew: 'Slew started',
  axis_halt: 'Slew finished',
  exposure_start: 'Exposure started',
  exposure_end: 'Exposure finished',
  message: 'Chat message',
};

interface EventSoundProps {
  event: string;
  title: string;
  /** The names of all the sounds. */
  names: string[];
}

function EventSound({ event, title, names }: EventSoundProps) {
  const [sound, setSound] = useStore<string>(`audio.sounds.${event}`);
  const { showError } = useFeedback();

  // The file may have been deleted.
  const isMissing = sound !== '' && !names.includes(sound);

  return (
    <SettingRow title={title}>
      <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
        <HeaderIconButton
          Icon={Play}
          label={`Play the sound for ${title.toLowerCase()}`}
          disabled={sound === ''}
          onClick={() => playSound(sound).catch(showError)}
        />
        <Select
          displayEmpty
          value={sound}
          onChange={({ target }) => setSound(target.value)}
          slotProps={{ input: { 'aria-label': title } }}
          sx={{ width: 200 }}
        >
          <MenuItem value=''>None</MenuItem>
          {isMissing && <MenuItem value={sound}>{sound}</MenuItem>}
          {names.map((name) => (
            <MenuItem key={name} value={name}>
              {name}
            </MenuItem>
          ))}
        </Select>
      </Stack>
    </SettingRow>
  );
}

interface AddSoundButtonProps {
  /** Called after adding a file. */
  onAdd: () => void;
}

function AddSoundButton({ onAdd }: AddSoundButtonProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const { showError } = useFeedback();

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Otherwise there is no event if the same file is selected again.
    event.target.value = '';
    if (file) addSound(file).then(onAdd).catch(showError);
  };

  return (
    <>
      <Button size='small' onClick={() => inputRef.current?.click()}>
        Add file
      </Button>
      <input
        ref={inputRef}
        hidden
        type='file'
        accept='.wav,.mp3'
        aria-label='Sound file'
        onChange={handleChange}
      />
    </>
  );
}

export default function SoundsPane() {
  const [mode, setMode] = useStore<string>('audio.mode');
  const [names, setNames] = React.useState<string[]>([]);
  const { showError } = useFeedback();

  const updateNames = React.useCallback(() => {
    listSounds().then(setNames).catch(showError);
  }, [showError]);

  React.useEffect(updateNames, [updateNames]);

  return (
    <Pane title='Sounds'>
      <Section title='General'>
        <SettingList>
          <SettingRow
            title='Play sounds'
            description='Errors are the failed commands, from any user, and the alerts.'
          >
            <SegmentedControl
              label='Play sounds'
              options={MODES}
              value={mode}
              onChange={setMode}
            />
          </SettingRow>
          <BooleanOption
            title='Mute'
            description='Also in the boson menu.'
            param='audio.muted'
          />
        </SettingList>
      </Section>
      <Section title='Events' action={<AddSoundButton onAdd={updateNames} />}>
        <SettingList>
          {Object.entries(EVENTS).map(([event, title]) => (
            <EventSound key={event} event={event} title={title} names={names} />
          ))}
        </SettingList>
      </Section>
    </Pane>
  );
}
