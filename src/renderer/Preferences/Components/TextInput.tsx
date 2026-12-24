/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-15
 *  @Filename: TextInput.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  FormControl,
  InputBase,
  InputLabel,
  type InputLabelProps,
  styled,
} from '@mui/material';
import React from 'react';
import { useStore } from 'renderer/hooks';
import { parsePort } from './port';

export const BaseTextInput = styled(InputBase)(({ theme }) => ({
  'label + &': {
    marginTop: theme.spacing(2.5),
  },
  '& .MuiInputBase-input': {
    borderRadius: '2px',
    position: 'relative',
    backgroundColor: theme.palette.mode === 'light' ? '#e3e5e8' : '#202225',
    fontSize: 13,
    padding: '10px 12px',
  },
  '&.Mui-error .MuiInputBase-input': {
    outline: `1px solid ${theme.palette.error.main}`,
  },
}));

export const BaseInputLabel = styled(
  ({ children, ...props }: InputLabelProps) => (
    <InputLabel shrink {...props}>
      {children}
    </InputLabel>
  )
)(({ theme }) => ({
  fontWeight: 700,
  fontSize: 13,
  color: theme.palette.text.secondary,
  '&.Mui-focused': { color: theme.palette.text.secondary },
}));

export interface TextInputProps {
  label: string;
  param: string;
  fullWidth?: boolean;
}

export default function TextInput(props: TextInputProps) {
  const { label, param, fullWidth = false } = props;
  const [value, setValue] = useStore<string>(param);

  return (
    <FormControl variant='standard' fullWidth={fullWidth}>
      <BaseInputLabel>{label.toUpperCase()}</BaseInputLabel>
      <BaseTextInput
        onChange={(event) => setValue(event.target.value.trim())}
        value={value}
        fullWidth={fullWidth}
        spellCheck={false}
      />
    </FormControl>
  );
}

/** Like `TextInput`, for a port. Only saves the value if it is valid. */
export function PortInput(props: TextInputProps) {
  const { label, param, fullWidth = false } = props;
  const [value, setValue] = useStore<number>(param);
  // What the user is typing.
  const [text, setText] = React.useState<string | null>(null);

  const handleChange = (newText: string) => {
    setText(newText);
    const port = parsePort(newText);
    if (port !== null) setValue(port);
  };

  return (
    <FormControl variant='standard' fullWidth={fullWidth}>
      <BaseInputLabel>{label.toUpperCase()}</BaseInputLabel>
      <BaseTextInput
        onChange={(event) => handleChange(event.target.value)}
        onBlur={() => setText(null)}
        value={text ?? value.toString()}
        error={text !== null && parsePort(text) === null}
        fullWidth={fullWidth}
      />
    </FormControl>
  );
}
