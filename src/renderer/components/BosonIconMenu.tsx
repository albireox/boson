/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-27
 *  @Filename: BosonIconMenu.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { LucideIcon } from 'lucide-react';
import {
  bindHover,
  bindMenu,
  usePopupState,
} from 'material-ui-popup-state/hooks';
import React from 'react';
import BosonHoverMenu from './BosonHoverMenu';
import HeaderIconButton from './HeaderIconButton';

/** Time to move the pointer from the button to the menu, in milliseconds. */
const CLOSE_DELAY = 300;

/** Closes the menu that is open in this window. */
let closeOpenMenu: (() => void) | null = null;

export interface BosonIconMenuProps {
  name: string;
  label: string;
  Icon: LucideIcon;
  active?: boolean;
  children: React.ReactNode;
}

/** A button that shows a menu while the pointer is over any of them. */
export default function BosonIconMenu(props: BosonIconMenuProps) {
  const { name, label, Icon, active, children } = props;

  const popupState = usePopupState({ variant: 'popover', popupId: name });
  const { open, close } = popupState;
  const timer = React.useRef<number>(undefined);

  const cancelClose = () => window.clearTimeout(timer.current);
  // There is a gap between the button and the menu, and the pointer does not always
  // move in a straight line.
  const closeLater = () => {
    cancelClose();
    timer.current = window.setTimeout(close, CLOSE_DELAY);
  };
  const handleOpen = (event: React.SyntheticEvent) => {
    cancelClose();
    // Do not wait if the pointer moves to the button of other menu.
    if (closeOpenMenu !== close) closeOpenMenu?.();
    closeOpenMenu = close;
    open(event);
  };

  React.useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (closeOpenMenu === close) closeOpenMenu = null;
    },
    [close]
  );

  return (
    <>
      <HeaderIconButton
        {...bindHover(popupState)}
        onMouseOver={handleOpen}
        onMouseLeave={closeLater}
        Icon={Icon}
        label={label}
        active={active}
        tooltip={false}
      />
      <BosonHoverMenu
        {...bindMenu(popupState)}
        onMouseOver={cancelClose}
        onMouseLeave={closeLater}
      >
        {children}
      </BosonHoverMenu>
    </>
  );
}
