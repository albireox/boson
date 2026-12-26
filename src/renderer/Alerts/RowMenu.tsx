/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: RowMenu.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Menu } from '@mui/material';
import React from 'react';

export interface MenuState<T> {
  top: number;
  left: number;
  item: T;
}

/** The state of the menu of the rows of a table. */
export function useRowMenu<T>() {
  const [menu, setMenu] = React.useState<MenuState<T> | null>(null);

  const open = (event: React.MouseEvent, item: T) => {
    event.preventDefault();
    setMenu({ top: event.clientY - 6, left: event.clientX + 2, item });
  };

  return { menu, open, close: () => setMenu(null) };
}

interface RowMenuProps {
  position: { top: number; left: number } | null;
  onClose: () => void;
  children: React.ReactNode;
}

export default function RowMenu({ position, onClose, children }: RowMenuProps) {
  return (
    <Menu
      open={position !== null}
      onClose={onClose}
      anchorReference='anchorPosition'
      anchorPosition={position ?? undefined}
    >
      {children}
    </Menu>
  );
}
