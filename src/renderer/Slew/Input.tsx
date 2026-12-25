/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Input.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { InputAdornment, TextField, type TextFieldProps } from '@mui/material';

interface InputProps extends Omit<TextFieldProps, 'error' | 'onChange'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** At the right of the value. */
  unit?: React.ReactNode;
  /** What is wrong with the value. */
  error?: string;
}

/** A field with a unit. If the value is wrong it says why. */
export default function Input(props: InputProps) {
  const { label, onChange, unit, error, helperText, ...rest } = props;

  return (
    <TextField
      {...rest}
      label={label}
      onChange={(event) => onChange(event.target.value)}
      error={error !== undefined}
      helperText={error ?? helperText}
      slotProps={{
        htmlInput: { 'aria-label': label, autoComplete: 'off' },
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
