/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-15
 *  @Filename: TextInput.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { TextField } from '@mui/material';
import React from 'react';
import { useStore } from 'renderer/hooks';
import { parsePort } from './port';

export interface TextInputProps {
  label?: string;
  /** If there is no visible label. */
  ariaLabel?: string;
  param: string;
}

/** A field to edit a value of the configuration. */
export default function TextInput(props: TextInputProps) {
  const { label, ariaLabel, param } = props;
  const [value, setValue] = useStore<string>(param);

  return (
    <TextField
      fullWidth
      label={label}
      value={value}
      onChange={(event) => setValue(event.target.value.trim())}
      slotProps={{ htmlInput: { 'aria-label': ariaLabel } }}
    />
  );
}

/** Like `TextInput`, for a port. Only saves the value if it is valid. */
export function PortInput({ label, param }: TextInputProps) {
  const [value, setValue] = useStore<number>(param);
  // What the user is typing.
  const [text, setText] = React.useState<string | null>(null);

  const handleChange = (newText: string) => {
    setText(newText);
    const port = parsePort(newText);
    if (port !== null) setValue(port);
  };

  return (
    <TextField
      fullWidth
      label={label}
      value={text ?? value.toString()}
      onChange={(event) => handleChange(event.target.value)}
      onBlur={() => setText(null)}
      error={text !== null && parsePort(text) === null}
    />
  );
}
