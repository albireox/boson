/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: BosonMenuItem.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, MenuItem, type MenuItemProps } from '@mui/material';
import { Check } from 'lucide-react';

export interface BosonMenuItemProps extends Omit<MenuItemProps, 'onSelect'> {
  text: string;
  /** Shown before the text. */
  preview?: React.ReactNode;
  /** Shows if the item is selected. If missing the item cannot be selected. */
  checked?: boolean;
  onSelect: (text: string) => void;
}

/** An item of a menu that can be on or off. */
export default function BosonMenuItem(props: BosonMenuItemProps) {
  const { text, preview, checked, onSelect, ...rest } = props;

  return (
    <MenuItem
      role={checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
      aria-checked={checked}
      onClick={() => onSelect(text)}
      {...rest}
    >
      {preview}
      <Box sx={{ flexGrow: 1, pr: 3 }}>{text}</Box>
      <Check size={14} visibility={checked ? 'visible' : 'hidden'} />
    </MenuItem>
  );
}
