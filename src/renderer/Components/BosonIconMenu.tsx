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
import BosonHoverMenu from './BosonHoverMenu';
import HeaderIconButton from './HeaderIconButton';

export interface BosonIconMenuProps {
  name: string;
  label: string;
  Icon: LucideIcon;
  active?: boolean;
  children: React.ReactNode;
}

export default function BosonIconMenu(props: BosonIconMenuProps) {
  const { name, label, Icon, active, children } = props;

  const popupState = usePopupState({ variant: 'popover', popupId: name });

  return (
    <>
      <HeaderIconButton
        {...bindHover(popupState)}
        Icon={Icon}
        label={label}
        active={active}
        tooltip={false}
      />
      <BosonHoverMenu {...bindMenu(popupState)}>{children}</BosonHoverMenu>
    </>
  );
}
