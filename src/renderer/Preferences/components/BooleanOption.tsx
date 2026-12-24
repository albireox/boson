/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-12-15
 *  @Filename: BooleanOption.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Switch } from '@mui/material';
import { useStore } from 'renderer/hooks';
import { SettingRow } from './Section';

interface BooleanOptionProps {
  title: string;
  param: string;
  description?: string;
  disabled?: boolean;
}

export default function BooleanOption(props: BooleanOptionProps) {
  const { title, param, description, disabled } = props;

  const [value, setValue] = useStore<boolean>(param);

  return (
    <SettingRow title={title} description={description}>
      <Switch
        disabled={disabled}
        checked={value}
        onChange={(_, checked) => setValue(checked)}
        slotProps={{ input: { 'aria-label': title } }}
      />
    </SettingRow>
  );
}
