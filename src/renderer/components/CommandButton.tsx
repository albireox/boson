/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: CommandButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, type ButtonProps, Tooltip } from '@mui/material';
import React from 'react';
import { type CommandOptions, useCommand } from 'renderer/hooks';
import type { CommandState } from 'renderer/hooks/CommandRunner';

export interface CommandButtonProps
  extends CommandOptions, Omit<ButtonProps, 'onClick' | 'color' | 'loading'> {
  tooltip?: string;
  runningTooltip?: string;
  /** What to show while the command is running. By default, the same. */
  runningText?: React.ReactNode;
  /** The colour while the command is running, such as `error` if the button stops it. */
  runningColor?: ButtonProps['color'];
  onStateChange?: (state: CommandState) => void;
}

/**
 * A button that sends a command. It is red if the command failed. While it is running,
 * clicking on it asks whether to cancel the command.
 */
export default function CommandButton(props: CommandButtonProps) {
  const {
    command,
    abortCommand,
    before,
    requireConfirmation,
    isRunning,
    tooltip = '',
    runningTooltip = 'Click to cancel the command',
    runningText,
    runningColor = 'primary',
    onStateChange,
    children,
    ...rest
  } = props;

  const { state, onClick } = useCommand({
    command,
    abortCommand,
    before,
    requireConfirmation,
    isRunning,
  });
  const running = state === 'running';

  const handleStateChange = React.useEffectEvent((newState: CommandState) =>
    onStateChange?.(newState)
  );
  React.useEffect(() => handleStateChange(state), [state]);

  return (
    <Tooltip title={running ? runningTooltip : tooltip}>
      {/* The tooltips do not work if the button is disabled. */}
      <span>
        <Button
          {...rest}
          color={
            running ? runningColor : state === 'error' ? 'error' : 'primary'
          }
          aria-busy={running}
          onClick={onClick}
          sx={[
            running && {
              '@keyframes boson-running': { '50%': { opacity: 0.45 } },
              animation: 'boson-running 1.5s ease-in-out infinite',
            },
            ...(Array.isArray(rest.sx) ? rest.sx : [rest.sx]),
          ]}
        >
          {running ? (runningText ?? children) : children}
        </Button>
      </span>
    </Tooltip>
  );
}
