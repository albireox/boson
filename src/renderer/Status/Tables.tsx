/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Tables.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import type { Keyword } from 'renderer/api';
import { getValueColor, Panel } from 'renderer/components';
import { useAngleFormat, useNow } from 'renderer/hooks';
import {
  getAngleUnit,
  getAxes,
  getAxisOffsets,
  getOffsets,
  getSlew,
  getSlewProgress,
} from 'renderer/tcc';

interface Props {
  keywords: Record<string, Keyword | undefined>;
  /** Whether the values are reliable. */
  current: boolean;
}

interface AxesProps extends Props {
  /** Whether to show the values that only the TCC at APO has. */
  isApo: boolean;
}

interface OffsetTableProps {
  headers: string[];
  rows: [label: string, values: string[]][];
  current: boolean;
}

function OffsetTable({ headers, rows, current }: OffsetTableProps) {
  return (
    <Table sx={{ '& td, & th': { whiteSpace: 'nowrap' } }}>
      <TableHead>
        <TableRow>
          <TableCell />
          {headers.map((header) => (
            <TableCell key={header} align='right'>
              {header}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map(([label, values], row) => (
          <TableRow key={row}>
            <TableCell sx={{ color: 'text.secondary' }}>{label}</TableCell>
            {headers.map((header, index) => (
              <TableCell
                key={header}
                align='right'
                sx={{ color: getValueColor(current) }}
              >
                {values[index]}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function Offsets({ keywords, current }: Props) {
  const format = useAngleFormat();
  const { labels, object, rotated, boresight } = getOffsets(keywords, format);

  return (
    <Panel title='Offsets' note={getAngleUnit(format)} flush>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
        }}
      >
        <OffsetTable
          headers={['Object arc', 'Object (X, Y)', 'Boresight']}
          rows={[
            [`${labels[0]} / X`, [object.x, rotated.x, boresight.x]],
            [`${labels[1]} / Y`, [object.y, rotated.y, boresight.y]],
          ]}
          current={current}
        />
        <OffsetTable
          headers={['Az', 'Alt', 'Rot']}
          rows={[
            ['Calibration', getAxisOffsets(keywords['tcc.CalibOff'], format)],
            ['Guide', getAxisOffsets(keywords['tcc.GuideOff'], format)],
          ]}
          current={current}
        />
      </Box>
    </Panel>
  );
}

export function Axes({ keywords, current, isApo }: AxesProps) {
  const slew = getSlew(keywords);
  const isSlewing = slew.visible && current;
  const now = useNow(isSlewing ? 100 : null);
  const { percent, remaining } = getSlewProgress(
    (now - slew.start) / 1000,
    slew.duration
  );

  return (
    <Panel
      title='Axes'
      note={isSlewing && `Slewing: ${remaining} s remaining`}
      flush
    >
      {isSlewing && (
        <LinearProgress
          variant='determinate'
          aria-label='Slew progress'
          value={percent}
          sx={{ mx: 2, mb: 1 }}
        />
      )}
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Axis</TableCell>
            <TableCell align='right'>Position (°)</TableCell>
            {/* At LCO it is always the same as the position. */}
            {isApo && <TableCell align='right'>Target (°)</TableCell>}
            <TableCell>State</TableCell>
            {isApo && (
              <>
                <TableCell>Error</TableCell>
                <TableCell sx={{ width: '40%' }}>Controller</TableCell>
              </>
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {getAxes(keywords).map((axis) => {
            const color = getValueColor(current);
            return (
              <TableRow key={axis.name}>
                <TableCell sx={{ color: 'text.secondary' }}>
                  {axis.name}
                </TableCell>
                <TableCell align='right' sx={{ color }}>
                  {axis.position}
                </TableCell>
                {isApo && (
                  <TableCell align='right' sx={{ color }}>
                    {axis.target}
                  </TableCell>
                )}
                <TableCell
                  sx={{ color: getValueColor(current, axis.stateSeverity) }}
                >
                  {axis.state}
                </TableCell>
                {isApo && (
                  <>
                    <TableCell sx={{ color }}>{axis.errorCode}</TableCell>
                    <TableCell
                      sx={{
                        color: getValueColor(current, axis.status.severity),
                      }}
                    >
                      {axis.status.text}
                    </TableCell>
                  </>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Panel>
  );
}
