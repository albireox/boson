/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: LoopLog.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { Trash2 } from 'lucide-react';
import React from 'react';
import { getValueColor, HeaderIconButton, Panel } from 'renderer/components';
import type { LoopEntry } from './LoopRunner';

const STATES = {
  running: { text: 'Running', color: 'text.secondary' },
  succeeded: { text: 'OK', color: getValueColor(true) },
  failed: { text: 'Failed', color: getValueColor(true, 'error') },
  stopped: { text: 'Stopped', color: getValueColor(true, 'warning') },
} as const;

const Row = React.memo(function Row({ entry }: { entry: LoopEntry }) {
  const { date, cycle, text, state, duration, error } = entry;
  return (
    <TableRow>
      <TableCell sx={{ color: 'text.secondary' }}>
        {new Date(date).toISOString().slice(11, 19)}
      </TableCell>
      <TableCell align='right' sx={{ color: 'text.secondary' }}>
        {cycle}
      </TableCell>
      <TableCell sx={{ width: '100%', overflowWrap: 'anywhere' }}>
        {text}
        {error && (
          <Typography variant='body2' color='error'>
            {error}
          </Typography>
        )}
      </TableCell>
      <TableCell sx={{ color: STATES[state].color }}>
        {STATES[state].text}
      </TableCell>
      <TableCell
        align='right'
        sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}
      >
        {duration === undefined ? '' : `${(duration / 1000).toFixed(1)} s`}
      </TableCell>
    </TableRow>
  );
});

interface LoopLogProps {
  entries: readonly LoopEntry[];
  onClear: () => void;
}

/** The commands that the loop has sent, newest first. */
export default function LoopLog({ entries, onClear }: LoopLogProps) {
  return (
    <Panel
      title='Results'
      flush
      fill
      actions={
        <HeaderIconButton
          Icon={Trash2}
          label='Clear the results'
          onClick={onClear}
          sx={{ mr: -0.75 }}
        />
      }
    >
      <Table stickyHeader>
        <TableHead>
          <TableRow>
            <TableCell>UTC</TableCell>
            <TableCell align='right'>Cycle</TableCell>
            <TableCell>Command</TableCell>
            <TableCell>Result</TableCell>
            <TableCell align='right'>Time</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {entries.toReversed().map((entry) => (
            <Row key={entry.id} entry={entry} />
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}
