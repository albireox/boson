/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: StageSelect.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Chip, Divider, MenuItem, TextField } from '@mui/material';
import { Check } from 'lucide-react';
import { MACROS, type MacroName } from './macros';

interface StageSelectProps {
  macro: MacroName;
  selected: string[];
  onChange: (values: string[]) => void;
  autoMode?: boolean;
  disabled?: boolean;
}

function renderSelected(value: unknown) {
  const selected = value as string[];
  if (selected.includes('auto')) return 'Auto';
  if (selected.length === 0) return 'All stages';
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
      {selected.map((stage) => (
        <Chip key={stage} label={stage} sx={{ height: 20 }} />
      ))}
    </Box>
  );
}

function Item({ text, checked }: { text: string; checked: boolean }) {
  return (
    <>
      <Box sx={{ flexGrow: 1, pr: 3 }}>{text}</Box>
      <Check size={14} visibility={checked ? 'visible' : 'hidden'} />
    </>
  );
}

export default function StageSelect(props: StageSelectProps) {
  const { macro, selected, onChange, autoMode, disabled } = props;

  return (
    <TextField
      select
      label='Stages'
      value={selected}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as unknown as string[])}
      slotProps={{
        select: {
          multiple: true,
          displayEmpty: true,
          renderValue: renderSelected,
        },
      }}
      sx={{ width: 180 }}
    >
      {autoMode && (
        <MenuItem value='auto'>
          <Item text='Auto' checked={selected.includes('auto')} />
        </MenuItem>
      )}
      <MenuItem value='all'>
        <Item text='All stages' checked={selected.length === 0} />
      </MenuItem>
      <Divider />
      {MACROS[macro].stages.map((stage) => (
        <MenuItem key={stage} value={stage}>
          <Item text={stage} checked={selected.includes(stage)} />
        </MenuItem>
      ))}
    </TextField>
  );
}
