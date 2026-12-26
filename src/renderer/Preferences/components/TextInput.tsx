/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-15
 *  @Filename: TextInput.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { InputAdornment, TextField } from '@mui/material';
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
interface NumberInputProps extends TextInputProps {
  /** Returns `null` if what the user is typing is not valid, and then it is not saved. */
  parse: (text: string) => number | null;
  /** At the right of the number. */
  unit?: string;
}

export function NumberInput(props: NumberInputProps) {
  const { label, ariaLabel, param, parse, unit } = props;
  const [value, setValue] = useStore<number>(param);
  // What the user is typing.
  const [text, setText] = React.useState<string | null>(null);

  const handleChange = (newText: string) => {
    setText(newText);
    const number = parse(newText);
    if (number !== null) setValue(number);
  };

  return (
    <TextField
      fullWidth
      label={label}
      value={text ?? value.toString()}
      onChange={(event) => handleChange(event.target.value)}
      onBlur={() => setText(null)}
      error={text !== null && parse(text) === null}
      slotProps={{
        htmlInput: { 'aria-label': ariaLabel },
        input: unit
          ? {
              endAdornment: (
                <InputAdornment position='end'>{unit}</InputAdornment>
              ),
            }
          : {},
      }}
    />
  );
}

export function PortInput(props: TextInputProps) {
  return <NumberInput {...props} parse={parsePort} />;
}
