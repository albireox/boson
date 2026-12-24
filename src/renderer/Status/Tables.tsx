/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Tables.tsx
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
import { getAxes, getAxisOffsets, getOffsets } from './values';

interface Props {
  keywords: Record<string, Keyword | undefined>;
}

const NOWRAP = { '& td, & th': { whiteSpace: 'nowrap' } };

export function Offsets({ keywords }: Props) {
  const { labels, object, rotated, boresight } = getOffsets(keywords);
  const calib = getAxisOffsets(keywords['tcc.CalibOff']);
  const guide = getAxisOffsets(keywords['tcc.GuideOff']);
  const dms = (value: string) => `${value}°'"`;

  return (
    <>
      <TableContainer>
        <Table sx={NOWRAP}>
          <TableHead>
            <TableRow>
              <TableCell>Offset</TableCell>
              <TableCell>Object arc</TableCell>
              <TableCell>Object (X, Y)</TableCell>
              <TableCell>Boresight</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(['x', 'y'] as const).map((axis, index) => (
              <TableRow key={axis}>
                <TableCell>
                  {labels[index]} / {axis.toUpperCase()}
                </TableCell>
                <TableCell>{dms(object[axis])}</TableCell>
                <TableCell>{dms(rotated[axis])}</TableCell>
                <TableCell>{dms(boresight[axis])}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <TableContainer>
        <Table sx={NOWRAP}>
          <TableHead>
            <TableRow>
              <TableCell>Offset</TableCell>
              <TableCell>Az</TableCell>
              <TableCell>Alt</TableCell>
              <TableCell>Rot</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {[['Calib off', calib] as const, ['Guide off', guide] as const].map(
              ([label, values]) => (
                <TableRow key={label}>
                  <TableCell>{label}</TableCell>
                  {values.map((value, index) => (
                    <TableCell key={index}>{dms(value)}</TableCell>
                  ))}
                </TableRow>
              )
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
}

const getColor = (severity: 'error' | 'warning' | undefined) =>
  severity ? `${severity}.main` : undefined;

export function Axes({ keywords }: Props) {
  return (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Axis</TableCell>
            <TableCell align='right'>Position (°)</TableCell>
            <TableCell align='right'>Target (°)</TableCell>
            <TableCell>State</TableCell>
            <TableCell>Error</TableCell>
            <TableCell sx={{ width: '40%' }}>Status</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {getAxes(keywords).map((axis) => (
            <TableRow key={axis.name}>
              <TableCell>{axis.name}</TableCell>
              <TableCell align='right'>{axis.position}</TableCell>
              <TableCell align='right'>{axis.target}</TableCell>
              <TableCell sx={{ color: getColor(axis.stateSeverity) }}>
                {axis.state}
              </TableCell>
              <TableCell>{axis.errorCode}</TableCell>
              <TableCell sx={{ color: getColor(axis.status.severity) }}>
                {axis.status.text}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
