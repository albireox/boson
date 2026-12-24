/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: fields.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Checkbox, FormControlLabel, TextField } from '@mui/material';

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'number';
  disabled?: boolean;
  width?: number;
}

export function Field(props: FieldProps) {
  const { label, value, onChange, type, disabled, width = 80 } = props;

  return (
    <TextField
      label={label}
      type={type}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      sx={{ width }}
    />
  );
}

interface OptionProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Option({ label, checked, onChange, disabled }: OptionProps) {
  return (
    <FormControlLabel
      label={label}
      disabled={disabled}
      control={
        <Checkbox
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
      }
      sx={{ mr: 0, whiteSpace: 'nowrap' }}
    />
  );
}
