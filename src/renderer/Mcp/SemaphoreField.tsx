/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: SemaphoreField.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Tooltip } from '@mui/material';
import { CommandButton, Field, Value } from 'renderer/components';
import { isGuiding } from 'renderer/guiderStatus';
import {
  useFeedback,
  useIsCurrent,
  useIsExposing,
  useKeyword,
} from 'renderer/hooks';
import { GIVE_COMMAND, STEAL_COMMAND } from './commands';
import { getSemaphore, getStealWarnings, type Keywords } from './status';

/** Who has the semaphore, which is needed to move the axes, and buttons to change it. */
export default function SemaphoreField({ keywords }: { keywords: Keywords }) {
  const isCurrent = useIsCurrent();
  const { confirm } = useFeedback();
  const exposing = useIsExposing();
  const guiderStatus = useKeyword('cherno.guider_status');

  const keyword = keywords['mcp.semaphoreOwner'];
  const current = isCurrent(keyword);
  const { giveBlockedReason } = getSemaphore(current ? keyword : undefined);
  const owner = getSemaphore(keyword).owner ?? '?';

  const askSteal = async () => {
    const states = keywords['tcc.AxisCmdState'];
    const warnings = getStealWarnings(
      {
        'mcp.semaphoreOwner': current ? keyword : undefined,
        'tcc.AxisCmdState': isCurrent(states) ? states : undefined,
      },
      exposing,
      isCurrent(guiderStatus) && isGuiding(guiderStatus)
    );
    const accepted = await confirm({
      title: 'Steal the semaphore?',
      message: (
        <>
          {warnings.map((warning) => (
            <Box key={warning} sx={{ color: 'warning.main' }}>
              {warning}
            </Box>
          ))}
          The TCC cannot move the telescope, or continue tracking, until the
          semaphore is given back.
        </>
      ),
      accept: 'Steal',
    });
    return accepted || null;
  };

  return (
    <Field label='Semaphore'>
      <Stack
        direction='row'
        spacing={0.75}
        // In one line, and with enough space for the label.
        sx={{
          alignItems: 'center',
          maxWidth: 260,
          '& button': { whiteSpace: 'nowrap' },
          '& > span': { flexShrink: 0 },
        }}
      >
        <Tooltip title={owner}>
          <Box sx={{ minWidth: 0, display: 'flex', pr: 1.25 }}>
            <Value
              current={current}
              sx={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {owner}
            </Value>
          </Box>
        </Tooltip>
        <CommandButton
          size='small'
          command={STEAL_COMMAND}
          before={askSteal}
          tooltip='Take the semaphore, even if someone else has it'
          aria-label='Steal the semaphore'
        >
          Steal
        </CommandButton>
        <CommandButton
          size='small'
          command={GIVE_COMMAND}
          disabled={current && giveBlockedReason !== undefined}
          tooltip={giveBlockedReason ?? 'Give the semaphore back to the TCC'}
          aria-label='Give the semaphore'
        >
          Give
        </CommandButton>
      </Stack>
    </Field>
  );
}
