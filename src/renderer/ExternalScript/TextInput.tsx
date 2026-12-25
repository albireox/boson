/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: TextInput.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { OutlinedInput, Stack, Typography } from '@mui/material';

interface TextInputProps {
  label: string;
  placeholder?: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

/** A parameter with several lines of text, below its label. */
export default function TextInput(props: TextInputProps) {
  const { label, placeholder, value, disabled, onChange } = props;
  return (
    <Stack spacing={0.5}>
      <Typography variant='body2' color='textSecondary'>
        {label}
      </Typography>
      <OutlinedInput
        fullWidth
        inputComponent='textarea'
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={({ target }) => onChange(target.value)}
        inputProps={{
          'aria-label': label,
          spellCheck: false,
          autoCapitalize: 'off',
          autoCorrect: 'off',
        }}
        // As the editor of the loop commands.
        sx={(theme) => ({
          height: 160,
          '& textarea': {
            boxSizing: 'border-box',
            height: '100%',
            px: 1.5,
            py: 1,
            resize: 'none',
            fontFamily: theme.typography.fontFamilyMono,
            fontSize: 12.5,
            lineHeight: '20px',
          },
        })}
      />
    </Stack>
  );
}
