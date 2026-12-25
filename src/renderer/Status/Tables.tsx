/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Tables.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import type { Keyword } from 'renderer/api';
import { getValueColor, Panel, StatusBadge } from 'renderer/components';
import { useAngleFormat, useNow } from 'renderer/hooks';
import {
  getAngleUnit,
  getAxes,
  getAxisOffsets,
  getOffsets,
  getSlew,
  getSlewProgress,
  hasValue,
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

/**
 * Fixed, so that the columns do not move when the state changes. Those of the badges are
 * enough for the longest texts, and the last column uses the rest.
 */
const AXES_WIDTHS = {
  axis: 50,
  position: 110,
  target: 95,
  state: 145,
  error: 165,
};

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
      note={
        // In the title, so that the height of the window does not change.
        isSlewing && (
          <Stack
            direction='row'
            spacing={1.5}
            sx={{ alignItems: 'center', justifyContent: 'flex-end' }}
          >
            <LinearProgress
              variant='determinate'
              aria-label='Slew progress'
              value={percent}
              sx={{ width: 160 }}
            />
            <span>{`Slewing: ${remaining} s remaining`}</span>
          </Stack>
        )
      }
      flush
    >
      <Table sx={{ tableLayout: 'fixed' }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: AXES_WIDTHS.axis }}>Axis</TableCell>
            <TableCell align='right' sx={{ width: AXES_WIDTHS.position }}>
              Position (°)
            </TableCell>
            {/* At LCO it is always the same as the position. */}
            {isApo && (
              <TableCell align='right' sx={{ width: AXES_WIDTHS.target }}>
                Target (°)
              </TableCell>
            )}
            <TableCell sx={{ width: isApo ? AXES_WIDTHS.state : undefined }}>
              State
            </TableCell>
            {isApo && (
              <>
                <TableCell sx={{ width: AXES_WIDTHS.error }}>Error</TableCell>
                <TableCell>Controller</TableCell>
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
                <TableCell>
                  <StatusBadge
                    text={axis.state}
                    color={current ? axis.stateColor : undefined}
                  />
                </TableCell>
                {isApo && (
                  <>
                    <TableCell sx={{ color }}>
                      {hasValue(axis.errorCode) ? (
                        <StatusBadge
                          text={axis.errorCode}
                          color={current ? axis.errorColor : undefined}
                        />
                      ) : (
                        axis.errorCode
                      )}
                    </TableCell>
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
