/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Telemetry.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import { getValueColor } from 'renderer/components';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import { getTelemetry, TELEMETRY_KEYWORDS } from '../telemetry';
import Section from './Section';

export default function Telemetry() {
  const keywords = useKeywords(TELEMETRY_KEYWORDS);
  const isCurrent = useIsCurrent();

  const { rows, severity, summary, consistent } = getTelemetry(
    Object.fromEntries(
      TELEMETRY_KEYWORDS.map((name) => [name, keywords[name]?.values])
    )
  );
  const current =
    consistent &&
    TELEMETRY_KEYWORDS.every(
      (name) => name === 'apogee.vacuumAlt' || isCurrent(keywords[name])
    );

  return (
    <Section
      title='Telemetry'
      name='telemetry'
      summary={{ text: summary, severity }}
      current={current}
      flush
    >
      <Table
        sx={{
          '& tr > :first-of-type': { pl: 2 },
          '& tbody > tr:last-of-type > td': { borderBottom: 0 },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell>Sensor</TableCell>
            <TableCell align='right'>Current</TableCell>
            <TableCell align='right'>Threshold</TableCell>
            <TableCell />
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, index) => {
            const rowCurrent = row.keywords.every((name) =>
              isCurrent(keywords[name])
            );
            const color = getValueColor(rowCurrent, row.severity);
            return (
              <TableRow key={index}>
                <TableCell sx={{ color }}>{row.sensor}</TableCell>
                <TableCell align='right' sx={{ color }}>
                  {row.current}
                </TableCell>
                <TableCell align='right' sx={{ color }}>
                  {row.threshold}
                </TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>
                  {row.units}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Section>
  );
}
