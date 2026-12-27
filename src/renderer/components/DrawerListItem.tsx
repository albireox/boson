/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-05
 *  @Filename: DrawerListItem.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { ListItem, ListItemButton, Tooltip, Typography } from '@mui/material';
import type { LucideIcon } from 'lucide-react';

export interface DrawerListItemProps {
  name: string;
  text: string;
  Icon: LucideIcon;
  open?: boolean;
  onClick?: (name: string) => void;
}

export default function DrawerListItem({
  name,
  text,
  Icon,
  open = false,
  onClick,
}: DrawerListItemProps) {
  return (
    <ListItem disablePadding sx={{ px: 1, py: '1px' }}>
      <Tooltip title={open ? '' : text} placement='right'>
        <ListItemButton
          aria-label={text}
          onClick={() => onClick?.(name)}
          sx={{
            // All of them fit in the main window with its minimum height.
            minHeight: 30,
            py: 0,
            gap: 1.5,
            px: open ? 1.25 : 0,
            justifyContent: open ? 'initial' : 'center',
            color: 'text.secondary',
            '&:hover': { color: 'text.primary' },
          }}
        >
          <Icon size={18} strokeWidth={1.75} style={{ flexShrink: 0 }} />
          {open && <Typography variant='overline'>{text}</Typography>}
        </ListItemButton>
      </Tooltip>
    </ListItem>
  );
}
