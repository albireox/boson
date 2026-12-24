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
import { getMirrorRow } from './values';

const HEADERS = [
  'Mirror',
  'State',
  'Piston (μm)',
  'X tilt (")',
  'Y tilt (")',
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
  const rows = [
    ['M1', getMirrorRow(props.primOrient, props.primState)] as const,
    ['M2', getMirrorRow(props.secOrient, props.secState)] as const,
  ];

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
            {HEADERS.map((header) => (
              <TableCell key={header}>{header}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(([mirror, row]) => (
            <TableRow key={mirror}>
              <TableCell>{mirror}</TableCell>
              <TableCell>{row.state}</TableCell>
              {row.values.map((value, index) => (
                <TableCell key={index}>{value}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
