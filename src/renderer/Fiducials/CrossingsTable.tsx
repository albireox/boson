/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: CrossingsTable.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material';
import React from 'react';
import {
  AXES,
  type Crossing,
  formatArcsec,
  formatPosition,
  formatTicks,
  formatTime,
  isProblem,
} from './crossings';
import { RESULTS } from './results';

/** Enough to find any recent problem. The plots have all of them. */
const MAX_ROWS = 300;

/** Each crossing also has its result, which never changes much, so most do not render. */
const Row = React.memo(
  function Row({ crossing }: { crossing: Crossing }) {
    const { date, index, position, error, change, result } = crossing;
    const axis = AXES.find(({ id }) => id === crossing.axis)!;
    const { text, getColor } = RESULTS[result];

    return (
      <TableRow hover>
        <TableCell sx={{ color: 'text.secondary' }}>
          {formatTime(date)}
        </TableCell>
        <TableCell>{axis.label}</TableCell>
        <TableCell align='right'>{index}</TableCell>
        <TableCell align='right'>{formatPosition(position)}</TableCell>
        <Tooltip
          title={error === undefined ? '' : formatArcsec(error, axis)}
          placement='left'
        >
          <TableCell align='right'>{formatTicks(error)}</TableCell>
        </Tooltip>
        <TableCell align='right' sx={{ color: 'text.secondary' }}>
          {formatTicks(change)}
        </TableCell>
        <TableCell
          sx={{ color: isProblem(result) ? 'error.main' : 'text.secondary' }}
        >
          <Stack direction='row' spacing={0.75} sx={{ alignItems: 'center' }}>
            {/* As in the plots. */}
            <Box
              aria-hidden
              sx={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                bgcolor: getColor,
              }}
            />
            <span>{text}</span>
          </Stack>
        </TableCell>
      </TableRow>
    );
  },
  // The objects are created again each time that there is a new crossing.
  (previous, next) =>
    previous.crossing.id === next.crossing.id &&
    previous.crossing.result === next.crossing.result
);

/** The last crossings, newest first. */
export default function CrossingsTable({
  crossings,
}: {
  crossings: Crossing[];
}) {
  return (
    <TableContainer sx={{ flexGrow: 1, minHeight: 0 }}>
      <Table
        stickyHeader
        sx={{ whiteSpace: 'nowrap', '& .MuiTableCell-root': { px: 1 } }}
      >
        <TableHead>
          <TableRow>
            <TableCell>UTC</TableCell>
            <TableCell>Axis</TableCell>
            <TableCell align='right'>No.</TableCell>
            <TableCell align='right'>Position</TableCell>
            <Tooltip title='Encoder minus the position in the table, in ticks'>
              <TableCell align='right'>Error</TableCell>
            </Tooltip>
            <Tooltip title='Since the last time that this fiducial was crossed, in ticks'>
              <TableCell align='right'>Change</TableCell>
            </Tooltip>
            <TableCell>Result</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {crossings
            .slice(-MAX_ROWS)
            .reverse()
            .map((crossing) => (
              <Row key={crossing.id} crossing={crossing} />
            ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
