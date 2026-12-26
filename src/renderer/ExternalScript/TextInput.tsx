/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: TextInput.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Stack, Typography } from '@mui/material';
import { LineEditor } from 'renderer/components';

interface TextInputProps {
  label: string;
  placeholder?: string;
  value: string;
  isRunning: boolean;
  /** The line that the script has highlighted, from zero. */
  current: number | null;
  onChange: (value: string) => void;
}

/** A parameter with several lines of text, below its label. */
export default function TextInput(props: TextInputProps) {
  const { label, placeholder, value, isRunning, current, onChange } = props;
  return (
    <Stack spacing={0.5}>
      <Typography variant='body2' color='textSecondary'>
        {label}
      </Typography>
      <LineEditor
        label={label}
        value={value}
        placeholder={placeholder}
        isRunning={isRunning}
        current={current}
        onChange={onChange}
      />
    </Stack>
  );
}
