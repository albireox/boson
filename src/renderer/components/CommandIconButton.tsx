/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: CommandIconButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { CircularProgress, IconButton, Tooltip } from '@mui/material';
import type { LucideIcon } from 'lucide-react';
import { type CommandOptions, useCommand } from 'renderer/hooks';

export interface CommandIconButtonProps extends CommandOptions {
  Icon: LucideIcon;
  label: string;
  runningLabel?: string;
  disabled?: boolean;
}

/** Like `CommandButton`, but only with an icon. */
export default function CommandIconButton(props: CommandIconButtonProps) {
  const { Icon, label, runningLabel, disabled, ...options } = props;
  const { state, onClick } = useCommand(options);
  const running = state === 'running';
  const text = running ? (runningLabel ?? `Cancel: ${label}`) : label;

  return (
    <Tooltip title={text}>
      <span>
        <IconButton
          aria-label={text}
          aria-busy={running}
          disabled={disabled}
          onClick={onClick}
          sx={{ color: state === 'error' ? 'error.main' : undefined }}
        >
          {running ? (
            <CircularProgress size={17} color='inherit' />
          ) : (
            <Icon size={17} strokeWidth={1.75} />
          )}
        </IconButton>
      </span>
    </Tooltip>
  );
}
