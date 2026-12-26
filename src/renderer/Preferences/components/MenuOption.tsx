/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2023-01-14
 *  @Filename: MenuOption.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { MenuItem, Select } from '@mui/material';
import { useStore } from 'renderer/hooks';
import { SettingRow } from './Section';

interface MenuOptionProps {
  title: string;
  option: string;
  values: string[] | number[];
  labels?: string[];
  description?: string;
}

export default function MenuOption(props: MenuOptionProps) {
  const { title, option, values, labels, description } = props;

  const [currentValue, setValue] = useStore<string | number>(option);

  return (
    <SettingRow title={title} description={description}>
      <Select
        value={currentValue}
        onChange={(event) => setValue(event.target.value)}
        slotProps={{ input: { 'aria-label': title } }}
        sx={{ minWidth: 130 }}
      >
        {values.map((value, index) => (
          <MenuItem value={value} key={value}>
            {labels?.[index] ?? value}
          </MenuItem>
        ))}
      </Select>
    </SettingRow>
  );
}
