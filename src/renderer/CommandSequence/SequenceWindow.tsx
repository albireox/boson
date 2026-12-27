/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: SequenceWindow.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
  Box,
  Button,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import React from 'react';
import {
  BosonHeader,
  getValueColor,
  Panel,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { useIsCurrent, useKeyword } from 'renderer/hooks';
import { getStrings } from 'renderer/keywords';
import useWarnings from 'renderer/Slew/useWarnings';
import { getRows, type SequenceRow } from './rows';
import useSequence from './useSequence';

const STATES = {
  running: { text: 'Running', color: 'info.main' },
  succeeded: { text: 'OK', color: getValueColor(true) },
  failed: { text: 'Failed', color: getValueColor(true, 'error') },
  stopped: { text: 'Stopped', color: getValueColor(true, 'warning') },
} as const;

function Row({ row }: { row: SequenceRow }) {
  const { text, state, duration, error } = row;
  return (
    <TableRow aria-current={state === 'running' ? 'step' : undefined}>
      <TableCell
        sx={{
          color: state ? 'text.primary' : 'text.secondary',
          overflowWrap: 'anywhere',
        }}
      >
        {text}
        {error && (
          <Typography variant='body2' color='error'>
            {error}
          </Typography>
        )}
      </TableCell>
      <TableCell sx={{ color: state ? STATES[state].color : 'text.secondary' }}>
        {state ? STATES[state].text : '-'}
      </TableCell>
      <TableCell align='right' sx={{ color: 'text.secondary' }}>
        {duration === undefined ? '' : `${(duration / 1000).toFixed(1)} s`}
      </TableCell>
    </TableRow>
  );
}

interface SequenceWindowProps {
  title: string;
  /** Sent one after the other. `wait <seconds>` is a pause. */
  commands: readonly string[];
  /** Why it cannot start now, if there is a reason. */
  problem?: string;
  /** What to do if it does not finish. It is only sent if the user asks for it. */
  cleanup: { warning: string; label: string; commands: readonly string[] };
  /** The options, over the commands. */
  children?: React.ReactNode;
}

/** A window that sends a sequence of commands, and stops if any of them fails. */
export default function SequenceWindow(props: SequenceWindowProps) {
  const { title, commands, problem, cleanup, children } = props;
  const { state, entries, outcome, sent, connectedAt, run, stop } =
    useSequence();
  const askWarnings = useWarnings();
  const isCurrent = useIsCurrent();
  const macrosKeyword = useKeyword('hal.running_macros');
  const macros = isCurrent(macrosKeyword)
    ? getStrings(macrosKeyword).filter(Boolean)
    : [];

  const id = commands.join('\n');
  const isIdle = state === 'idle';
  // What was sent, even if the options change while it runs.
  const isSent = sent !== null && (!isIdle || sent.id === id);
  const rows = isSent ? getRows(sent.commands, entries) : getRows(commands, []);

  const hasFailed =
    outcome !== null &&
    (!outcome.succeeded || entries.some((entry) => entry.state === 'failed'));

  // They can change while the user reads the question.
  const last = React.useRef({ problem, connectedAt });
  React.useEffect(() => {
    last.current = { problem, connectedAt };
  }, [problem, connectedAt]);

  const start = async () => {
    const accepted = await askWarnings({
      title: `Start ${title}?`,
      accept: 'Start',
      warnings:
        macros.length > 0 ? [`HAL is running ${macros.join(', ')}.`] : [],
    });
    if (!accepted || last.current.problem !== undefined) return;
    if (last.current.connectedAt !== connectedAt) return;
    run(commands, { id, stopOnFailure: true });
  };

  const getNote = () => {
    if (state === 'stopping') return 'Waiting for the last command';
    if (state === 'running') return 'Running';
    return problem ?? (isSent && outcome && !hasFailed ? 'Finished' : '');
  };

  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>{title}</WindowTitle>
        {isIdle ? (
          <Button
            variant='contained'
            disabled={
              connectedAt === null ||
              commands.length === 0 ||
              problem !== undefined
            }
            onClick={() => void start()}
          >
            Start
          </Button>
        ) : (
          <Button variant='contained' color='error' onClick={stop}>
            {state === 'running' ? 'Stop' : 'Do not wait'}
          </Button>
        )}
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack spacing={1.5}>
          {isIdle && hasFailed && (
            <Alert
              severity='warning'
              action={
                <Tooltip title={cleanup.commands.join(', ')}>
                  <span>
                    <Button
                      size='small'
                      sx={{ whiteSpace: 'nowrap' }}
                      disabled={connectedAt === null}
                      onClick={() =>
                        // Try all of them, even if one fails.
                        run(cleanup.commands, { id, stopOnFailure: false })
                      }
                    >
                      {cleanup.label}
                    </Button>
                  </span>
                </Tooltip>
              }
            >
              {outcome.reason
                ? `Stopped: ${outcome.reason}. `
                : 'Some commands failed. '}
              {cleanup.warning}
            </Alert>
          )}
          {children}
          <Panel
            title='Commands'
            flush
            note={
              <Box component='span' role='status'>
                {getNote()}
              </Box>
            }
          >
            {rows.length === 0 ? (
              <Typography
                variant='body2'
                color='textSecondary'
                sx={{ px: 2, pb: 1.5 }}
              >
                Nothing to do with these options
              </Typography>
            ) : (
              <Table sx={{ tableLayout: 'fixed' }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Command</TableCell>
                    <TableCell sx={{ width: 90 }}>Result</TableCell>
                    <TableCell align='right' sx={{ width: 90 }}>
                      Time
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row, index) => (
                    // They are always in the same order.
                    <Row key={index} row={row} />
                  ))}
                </TableBody>
              </Table>
            )}
          </Panel>
        </Stack>
      </WindowContent>
    </Box>
  );
}
