/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: ShutterRow.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, Stack, Tooltip } from '@mui/material';
import { Value } from 'renderer/components';
import type { ShutterAction } from '../commands';
import useDeviceCommand, { getVerbMessages } from '../useDeviceCommand';
import Row from './Row';

const ACTIONS: { action: ShutterAction; text: string }[] = [
  { action: 'open', text: 'Open' },
  { action: 'close', text: 'Close' },
];

interface ShutterRowProps {
  label: string;
  /** See `Row`. */
  isTitle?: boolean;
  /** The name of the shutter in the messages and tooltips, such as `cold shutter`. */
  name: string;
  /** What else the commands move, for the tooltips. */
  alsoMoves?: string;
  /** `null` if it is not known. */
  isOpen: boolean | null;
  current: boolean;
  getCommand: (action: ShutterAction) => string;
  onMessage: (message: string) => void;
}

/**
 * The state of a shutter, and a button for each command. Both are always available, since
 * the state may not be known.
 */
export default function ShutterRow(props: ShutterRowProps) {
  const { label, isTitle, name, alsoMoves, isOpen, current } = props;
  const { getCommand, onMessage } = props;
  const { isRunning, run } = useDeviceCommand(onMessage);

  return (
    <Row label={label} isTitle={isTitle}>
      <Value current={current && isOpen !== null}>
        {isOpen === null ? 'Unknown' : isOpen ? 'Open' : 'Closed'}
      </Value>
      <Stack direction='row' spacing={0.75} sx={{ ml: 'auto' }}>
        {ACTIONS.map(({ action, text }) => {
          const title = `${text} the ${name}`;
          return (
            <Tooltip
              key={action}
              title={alsoMoves ? `${title} and ${alsoMoves}` : title}
            >
              {/* The tooltips do not work if the button is disabled. */}
              <span>
                <Button
                  size='small'
                  aria-label={title}
                  disabled={isRunning}
                  onClick={() =>
                    void run(
                      getCommand(action),
                      getVerbMessages(`${text} ${name}`)
                    )
                  }
                  sx={{ minWidth: 60 }}
                >
                  {text}
                </Button>
              </span>
            </Tooltip>
          );
        })}
      </Stack>
    </Row>
  );
}
