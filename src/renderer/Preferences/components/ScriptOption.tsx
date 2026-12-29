/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: ScriptOption.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  InputAdornment,
  MenuItem,
  Select,
  Switch,
  TextField,
} from '@mui/material';
import type { Setting, SettingValue } from 'boson-script';
import React from 'react';
import { useStore } from 'renderer/hooks';
import { getSettingsKey, isValidSetting } from 'renderer/scripts/settings';
import { SettingRow } from './Section';

interface ControlProps<S extends Setting> {
  setting: S;
  value: SettingValue;
  onChange: (value: SettingValue) => void;
}

type InputSetting = Extract<Setting, { type: 'number' | 'text' }>;

/** For a number or a text. Only saves the value if it is valid. */
function InputControl(props: ControlProps<InputSetting>) {
  const { setting, value, onChange } = props;
  // What the user is typing.
  const [text, setText] = React.useState<string | null>(null);

  const isNumber = setting.type === 'number';
  const parse = (newText: string) =>
    isNumber ? (newText.trim() === '' ? NaN : Number(newText)) : newText;
  const unit = isNumber ? setting.unit : undefined;

  const handleChange = (newText: string) => {
    setText(newText);
    const newValue = parse(newText);
    if (isValidSetting(newValue, setting)) onChange(newValue);
  };

  return (
    <TextField
      value={text ?? String(value)}
      placeholder={isNumber ? undefined : setting.placeholder}
      onChange={(event) => handleChange(event.target.value)}
      onBlur={() => setText(null)}
      error={text !== null && !isValidSetting(parse(text), setting)}
      slotProps={{
        htmlInput: { 'aria-label': setting.label },
        input: {
          endAdornment: unit && (
            <InputAdornment position='end'>{unit}</InputAdornment>
          ),
        },
      }}
      sx={{ width: isNumber ? 130 : 220 }}
    />
  );
}

function Control({ setting, value, onChange }: ControlProps<Setting>) {
  switch (setting.type) {
    case 'boolean':
      return (
        <Switch
          checked={value === true}
          onChange={(_, checked) => onChange(checked)}
          slotProps={{ input: { 'aria-label': setting.label } }}
        />
      );
    case 'choice':
      return (
        <Select
          value={String(value)}
          onChange={(event) => onChange(event.target.value)}
          slotProps={{ input: { 'aria-label': setting.label } }}
          sx={{ minWidth: 130, maxWidth: 220 }}
        >
          {setting.options.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </Select>
      );
    default:
      return (
        <InputControl setting={setting} value={value} onChange={onChange} />
      );
  }
}

interface ScriptOptionProps {
  /** The label of the window of the script. */
  script: string;
  name: string;
  setting: Setting;
}

/** The control for a setting that a script, external or not, has defined. */
export default function ScriptOption(props: ScriptOptionProps) {
  const { script, name, setting } = props;
  const [saved, setSaved] = useStore<unknown>(
    `${getSettingsKey(script)}.${name}`
  );

  return (
    <SettingRow title={setting.label} description={setting.description}>
      <Control
        setting={setting}
        value={isValidSetting(saved, setting) ? saved : setting.default}
        onChange={setSaved}
      />
    </SettingRow>
  );
}
