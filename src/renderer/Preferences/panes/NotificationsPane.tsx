/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: NotificationsPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Button,
  MenuItem,
  Select,
  Slider,
  Stack,
  Typography,
} from '@mui/material';
import { Play } from 'lucide-react';
import React from 'react';
import { addSound, listSounds, playSound } from 'renderer/api';
import { HeaderIconButton, SegmentedControl } from 'renderer/components';
import { useFeedback, useStore } from 'renderer/hooks';
import BooleanOption from '../components/BooleanOption';
import Pane from '../components/Pane';
import { Section, SettingList, SettingRow } from '../components/Section';

const MODES = { on: 'All', minimal: 'Errors', chat: 'Chat', off: 'None' };
const MODE_DESCRIPTIONS = {
  on: 'All the events below',
  minimal: 'Only the failed commands, from any user, and the new alerts',
  chat: 'Only the new chat messages, if they are notified',
  off: 'No sounds, including those of the chat',
};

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

function Volume() {
  const [volume, setVolume] = useStore<number>('audio.volume');
  // While dragging. It is only saved at the end.
  const [dragged, setDragged] = React.useState<number | null>(null);

  return (
    <SettingRow
      title='Volume'
      description='Relative to that of the computer. Play one of the sounds below to try it.'
    >
      <Stack direction='row' spacing={2} sx={{ alignItems: 'center' }}>
        <Slider
          aria-label='Volume'
          min={0}
          max={100}
          step={5}
          value={dragged ?? volume}
          onChange={(_, value) => setDragged(value)}
          onChangeCommitted={(_, value) => {
            setVolume(value);
            setDragged(null);
          }}
          sx={{ width: 140 }}
        />
        <Typography
          variant='caption'
          sx={{ width: 36, textAlign: 'right', whiteSpace: 'nowrap' }}
        >
          {dragged ?? volume}%
        </Typography>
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

export default function NotificationsPane() {
  const [mode, setMode] = useStore<string>('audio.mode');
  const [names, setNames] = React.useState<string[]>([]);
  const { showError } = useFeedback();

  const updateNames = React.useCallback(() => {
    listSounds().then(setNames).catch(showError);
  }, [showError]);

  React.useEffect(updateNames, [updateNames]);

  return (
    <Pane title='Notifications'>
      <Section title='Chat'>
        <SettingList>
          <BooleanOption
            title='Notify new messages'
            description='With a notification and a sound, unless the chat is visible. Also in the chat.'
            param='chat.notifications'
          />
        </SettingList>
      </Section>
      <Section title='Sounds'>
        <SettingList>
          <SettingRow title='Play sounds'>
            <SegmentedControl
              label='Play sounds'
              options={MODES}
              descriptions={MODE_DESCRIPTIONS}
              value={mode}
              onChange={setMode}
            />
          </SettingRow>
          <BooleanOption
            title='Mute'
            description='Also in the boson menu.'
            param='audio.muted'
          />
          <Volume />
        </SettingList>
      </Section>
      <Section
        title='Sound of each event'
        action={<AddSoundButton onAdd={updateNames} />}
      >
        <SettingList>
          {Object.entries(EVENTS).map(([event, title]) => (
            <EventSound key={event} event={event} title={title} names={names} />
          ))}
        </SettingList>
      </Section>
    </Pane>
  );
}
