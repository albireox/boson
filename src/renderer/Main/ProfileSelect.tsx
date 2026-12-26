/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: ProfileSelect.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { MenuItem, TextField, type TextFieldProps } from '@mui/material';
import { useProfiles } from 'renderer/hooks';

interface ProfileSelectProps extends Pick<
  TextFieldProps,
  'label' | 'disabled' | 'sx'
> {
  /** Called with the name of the profile that the user selects. */
  onSelect: (name: string) => void;
}

/** The profile of the connection, and a menu to choose a different one. */
export default function ProfileSelect(props: ProfileSelectProps) {
  const { onSelect, label, ...rest } = props;
  const { profiles, current } = useProfiles();

  return (
    <TextField
      {...rest}
      select
      fullWidth
      size='small'
      label={label}
      // The profile may have been deleted.
      value={current in profiles ? current : ''}
      onChange={(event) => onSelect(event.target.value)}
      slotProps={{ select: { 'aria-label': 'Profile' } }}
    >
      {Object.entries(profiles).map(([name, { observatory }]) => (
        <MenuItem key={name} value={name}>
          {name.includes(observatory) ? name : `${name} (${observatory})`}
        </MenuItem>
      ))}
    </TextField>
  );
}
