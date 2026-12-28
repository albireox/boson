/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: RobotButtons.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import React from 'react';
import { CommandButton } from 'renderer/components';
import { useFeedback, useIsCurrent, useKeywords } from 'renderer/hooks';
import {
  getBlockedReason,
  getRobotCommand,
  getRobotDescription,
  getRobotWarning,
  ROBOT_KEYWORDS,
  type RobotAction,
  STOP_COMMAND,
} from './robots';

const LABELS: Record<RobotAction, { text: string; title: string }> = {
  unlock: { text: 'Unlock', title: 'Unlock the FPS' },
  unwind: { text: 'Unwind', title: 'Unwind the robots' },
  explode: { text: 'Explode', title: 'Explode the robots' },
};

/** The warnings change if the state of the FPS does while the question is open. */
function Question({ action }: { action: RobotAction }) {
  const warning = getRobotWarning(
    action,
    useKeywords(ROBOT_KEYWORDS),
    useIsCurrent()
  );

  return (
    <>
      <div>{getRobotDescription(action)}</div>
      {warning && (
        <Box role='alert' sx={{ color: 'warning.main', pt: 1 }}>
          {warning}
        </Box>
      )}
      <Typography variant='caption' component='div' sx={{ pt: 1 }}>
        {getRobotCommand(action)}
      </Typography>
    </>
  );
}

interface RobotButtonProps {
  action: RobotAction;
  /** The command that is running, or for which there is a question. */
  running: RobotAction | null;
  onRunningChange: (running: boolean) => void;
}

function RobotButton({ action, running, onRunningChange }: RobotButtonProps) {
  const { confirm, showError } = useFeedback();
  const { text, title } = LABELS[action];
  const blockedReason = getBlockedReason(
    action,
    useKeywords(ROBOT_KEYWORDS),
    useIsCurrent()
  );

  // It can change while the user reads the question.
  const lastReason = React.useRef(blockedReason);
  React.useEffect(() => {
    lastReason.current = blockedReason;
  }, [blockedReason]);

  const ask = async () => {
    const accepted = await confirm({
      title: `${title}?`,
      message: <Question action={action} />,
      accept: text,
    });
    if (!accepted) return null;
    if (lastReason.current === undefined) return true;
    showError(lastReason.current);
    return null;
  };

  return (
    <CommandButton
      size='small'
      fullWidth
      command={getRobotCommand(action)}
      abortCommand={action === 'unlock' ? undefined : STOP_COMMAND}
      before={ask}
      tooltip={blockedReason ?? title}
      runningTooltip={
        action === 'unlock' ? undefined : 'Click to stop the robots'
      }
      aria-label={title}
      // The one that is running can be cancelled.
      disabled={
        running === null ? blockedReason !== undefined : running !== action
      }
      onStateChange={(state) => onRunningChange(state === 'running')}
    >
      {text}
    </CommandButton>
  );
}

/** Buttons to unlock, unwind, and explode the robots. They always ask before. */
export default function RobotButtons() {
  const [running, setRunning] = React.useState<RobotAction | null>(null);

  return (
    <Stack
      direction='row'
      spacing={0.75}
      sx={{ pt: 1, '& > span': { flex: 1 } }}
    >
      {(Object.keys(LABELS) as RobotAction[]).map((action) => (
        <RobotButton
          key={action}
          action={action}
          running={running}
          onRunningChange={(isRunning) =>
            setRunning((current) => {
              if (isRunning) return action;
              return current === action ? null : current;
            })
          }
        />
      ))}
    </Stack>
  );
}
