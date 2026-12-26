/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: NumberOption.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import { type NumberLimits, parseNumber } from './number';
import { SettingRow } from './Section';
import { NumberInput } from './TextInput';

interface NumberOptionProps extends NumberLimits {
  title: string;
  param: string;
  description?: string;
  unit?: string;
}

export default function NumberOption(props: NumberOptionProps) {
  const { title, param, description, unit, ...limits } = props;

  return (
    <SettingRow title={title} description={description}>
      <Box sx={{ width: 130 }}>
        <NumberInput
          ariaLabel={title}
          param={param}
          unit={unit}
          parse={(text) => parseNumber(text, limits)}
        />
      </Box>
    </SettingRow>
  );
}
