/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-26
 *  @Filename: SearchBox.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { InputAdornment, OutlinedInput } from '@mui/material';
import type { InputBaseProps } from '@mui/material';
import { Search } from 'lucide-react';
import React from 'react';

interface SearchBoxProps extends Omit<
  InputBaseProps,
  'startAdornment' | 'size' | 'color'
> {
  expandedWidth?: number;
  defaultWidth?: number;
}

/** An input for searches, which is wider when it is being used. */
export default function SearchBox(props: SearchBoxProps) {
  const { value, expandedWidth = 270, defaultWidth = 160, ...rest } = props;

  const [focused, setFocused] = React.useState(false);

  return (
    <OutlinedInput
      sx={(theme) => ({
        width: focused || value ? expandedWidth : defaultWidth,
        maxWidth: '100%',
        pl: 1.25,
        pr: 0.75,
        transition: theme.transitions.create('width'),
        '& .MuiOutlinedInput-input': { px: 0, py: 0.5 },
      })}
      value={value}
      placeholder='Search'
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      startAdornment={
        <InputAdornment position='start'>
          <Search size={14} />
        </InputAdornment>
      }
      {...rest}
    />
  );
}
