/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: CollimatorPanel.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import React from 'react';
import { getValueColor, Panel } from 'renderer/components';
import type { State } from './status';

export interface Actuator {
  name: string;
  position: string;
  /** The position after the move that is being prepared. Only if it can be moved. */
  after?: string;
  isPositionCurrent: boolean;
  status: State;
  isStatusCurrent: boolean;
}

interface CollimatorPanelProps {
  unit: string;
  rows: readonly Actuator[];
  /** After the table. */
  children?: React.ReactNode;
}

export default function CollimatorPanel(props: CollimatorPanelProps) {
  const { unit, rows, children } = props;
  const hasAfter = rows.some(({ after }) => after !== undefined);
  const [expanded, setExpanded] = React.useState(true);

  return (
    <Panel
      title='Collimator'
      flush
      expanded={expanded}
      onToggle={() => setExpanded(!expanded)}
    >
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Actuator</TableCell>
            <TableCell align='right'>
              Position (
              <Box component='span' sx={{ textTransform: 'none' }}>
                {unit}
              </Box>
              )
            </TableCell>
            {hasAfter && <TableCell align='right'>After</TableCell>}
            <TableCell align='right'>Status</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(({ name, status, ...row }) => (
            <TableRow key={name}>
              <TableCell sx={{ color: 'text.secondary' }}>{name}</TableCell>
              <TableCell
                align='right'
                sx={{ color: getValueColor(row.isPositionCurrent) }}
              >
                {row.position}
              </TableCell>
              {hasAfter && <TableCell align='right'>{row.after}</TableCell>}
              <TableCell
                align='right'
                sx={{
                  color: getValueColor(row.isStatusCurrent, status.severity),
                }}
              >
                {status.label}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {children}
    </Panel>
  );
}
