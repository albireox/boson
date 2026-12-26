/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: HeaderIconButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { IconButton, type IconButtonProps, Tooltip } from '@mui/material';
import type { LucideIcon } from 'lucide-react';

export interface HeaderIconButtonProps extends IconButtonProps {
  Icon: LucideIcon;
  label: string;
  /** Whether the option that the button controls is on. */
  active?: boolean;
  /** Disable it if the button opens something over the tooltip. */
  tooltip?: boolean;
}

export default function HeaderIconButton(props: HeaderIconButtonProps) {
  const { Icon, label, active = false, tooltip = true, sx, ...rest } = props;

  return (
    <Tooltip title={tooltip ? label : ''}>
      <IconButton
        aria-label={label}
        sx={[
          { p: 0.75 },
          active && { color: 'text.primary', bgcolor: 'action.selected' },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
        {...rest}
      >
        <Icon size={17} strokeWidth={1.75} />
      </IconButton>
    </Tooltip>
  );
}
