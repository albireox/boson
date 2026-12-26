/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: MirrorTable.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import type { Keyword } from 'renderer/api';
import { getValueColor } from 'renderer/components';
import { useIsCurrent } from 'renderer/hooks';
import { getMirrorRow } from './values';

const HEADERS = [
  'Mirror',
  'State',
  'Piston (μm)',
  'X tilt (″)',
  'Y tilt (″)',
  'X trans (μm)',
  'Y trans (μm)',
];

interface MirrorTableProps {
  primOrient: Keyword | undefined;
  secOrient: Keyword | undefined;
  primState: Keyword | undefined;
  secState: Keyword | undefined;
}

export default function MirrorTable(props: MirrorTableProps) {
  const isCurrent = useIsCurrent();
  const rows = [
    { mirror: 'M1', orientation: props.primOrient, state: props.primState },
    { mirror: 'M2', orientation: props.secOrient, state: props.secState },
  ].map(({ mirror, orientation, state }) => ({
    mirror,
    ...getMirrorRow(orientation, state),
    stateColor: getValueColor(isCurrent(state)),
    valueColor: getValueColor(isCurrent(orientation)),
  }));

  return (
    <TableContainer>
      <Table
        sx={{
          '& td, & th': { whiteSpace: 'nowrap', px: 0.75 },
          // In capitals μm would read as mm.
          '& th': { textTransform: 'none' },
        }}
      >
        <TableHead>
          <TableRow>
            {HEADERS.map((header, index) => (
              // After the mirror and its state there are only numbers.
              <TableCell key={header} align={index < 2 ? 'left' : 'right'}>
                {header}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.mirror}>
              <TableCell sx={{ color: 'text.secondary' }}>
                {row.mirror}
              </TableCell>
              <TableCell sx={{ color: row.stateColor }}>{row.state}</TableCell>
              {row.values.map((value, index) => (
                <TableCell
                  key={index}
                  align='right'
                  sx={{ color: row.valueColor }}
                >
                  {value}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
