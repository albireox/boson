/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Fields.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Checkbox,
  FormControlLabel,
  InputAdornment,
  TextField,
} from '@mui/material';

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'number';
  unit?: string;
  disabled?: boolean;
  error?: boolean;
  /** What is used if it is empty. */
  placeholder?: string;
  /** A tooltip. */
  title?: string;
  onKeyDown?: React.KeyboardEventHandler;
  width: number;
}

/** An input with its label inside. */
export function Field(props: FieldProps) {
  const { label, value, onChange, type, unit, width, ...rest } = props;

  return (
    <TextField
      type={type}
      {...rest}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      slotProps={{
        htmlInput: { 'aria-label': label },
        input: {
          startAdornment: (
            <InputAdornment position='start' disableTypography>
              {label}
            </InputAdornment>
          ),
          endAdornment: unit && (
            <InputAdornment position='end' disableTypography>
              {unit}
            </InputAdornment>
          ),
        },
      }}
      sx={{
        width,
        '& .MuiInputAdornment-root': {
          typography: 'body2',
          color: 'text.secondary',
        },
        '& .MuiInputBase-root': { pr: 1.25 },
        '& input': { px: 0, textAlign: unit ? 'right' : 'left' },
      }}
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
      sx={{ ml: -0.5, mr: 0, whiteSpace: 'nowrap' }}
    />
  );
}
