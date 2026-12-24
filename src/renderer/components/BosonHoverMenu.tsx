/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: BosonHoverMenu.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import type { MenuProps } from '@mui/material';
import HoverMenu from 'material-ui-popup-state/HoverMenu';

/** A menu that opens below a button when the pointer is over it. */
export default function BosonHoverMenu(props: MenuProps) {
  return (
    <HoverMenu
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      transformOrigin={{ vertical: 'top', horizontal: 'center' }}
      {...props}
    />
  );
}
