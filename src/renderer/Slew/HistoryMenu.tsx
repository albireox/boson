/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: HistoryMenu.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, Menu, MenuItem } from '@mui/material';
import { History } from 'lucide-react';
import React from 'react';
import type { HistoryItem } from './history';

interface HistoryMenuProps<T> {
  items: HistoryItem<T>[];
  onSelect: (value: T) => void;
}

/** A button with a list of the previous values. Selecting one does not send it. */
export default function HistoryMenu<T>(props: HistoryMenuProps<T>) {
  const { items, onSelect } = props;
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);

  return (
    <>
      <Button
        startIcon={<History size={14} />}
        disabled={items.length === 0}
        aria-haspopup='menu'
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        History
      </Button>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
      >
        {items.map(({ label, value }) => (
          <MenuItem
            key={label}
            onClick={() => {
              setAnchor(null);
              onSelect(value);
            }}
          >
            {label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
