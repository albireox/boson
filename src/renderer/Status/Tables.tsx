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
  type StatusKeyword,
} from 'renderer/tcc';

interface Props {
  keywords: Record<string, Keyword | undefined>;
  /** Whether the values of all of these keywords are reliable. */
  isCurrent: (...names: StatusKeyword[]) => boolean;
}

interface AxesProps extends Props {
  /** Whether to show the values that only the TCC at APO has. */
  isApo: boolean;
}

interface OffsetTableProps {
  headers: string[];
  rows: {
    label: string;
    values: string[];
    /** Whether each value is reliable. */
    current: boolean[];
  }[];
}

function OffsetTable({ headers, rows }: OffsetTableProps) {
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
        {rows.map(({ label, values, current }, row) => (
          <TableRow key={row}>
            <TableCell sx={{ color: 'text.secondary' }}>{label}</TableCell>
            {headers.map((header, index) => (
              <TableCell
                key={header}
                align='right'
                sx={{ color: getValueColor(current[index]) }}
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

export function Offsets({ keywords, isCurrent }: Props) {
  const format = useAngleFormat();
  const { labels, object, rotated, boresight } = getOffsets(keywords, format);
  const objectCurrent = [
    isCurrent('tcc.ObjArcOff'),
    isCurrent('tcc.ObjArcOff', 'tcc.ObjInstAng'),
    isCurrent('tcc.Boresight'),
  ];
  const getAxisRow = (
    label: string,
    name: 'tcc.CalibOff' | 'tcc.GuideOff'
  ) => ({
    label,
    values: getAxisOffsets(keywords[name], format),
    current: Array(3).fill(isCurrent(name)),
  });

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
            {
              label: `${labels[0]} / X`,
              values: [object.x, rotated.x, boresight.x],
              current: objectCurrent,
            },
            {
              label: `${labels[1]} / Y`,
              values: [object.y, rotated.y, boresight.y],
              current: objectCurrent,
            },
          ]}
        />
        <OffsetTable
          headers={['Az', 'Alt', 'Rot']}
          rows={[
            getAxisRow('Calibration', 'tcc.CalibOff'),
            getAxisRow('Guide', 'tcc.GuideOff'),
          ]}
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

export function Axes({ keywords, isCurrent, isApo }: AxesProps) {
  const slew = getSlew(keywords);
  const isSlewing = slew.visible && isCurrent('tcc.AxisCmdState');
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
            const hasCurrentState = isCurrent('tcc.AxisCmdState');
            const hasCurrentError = isCurrent('tcc.AxisErrCode');
            return (
              <TableRow key={axis.name}>
                <TableCell sx={{ color: 'text.secondary' }}>
                  {axis.name}
                </TableCell>
                <TableCell
                  align='right'
                  sx={{ color: getValueColor(isCurrent('tcc.AxePos')) }}
                >
                  {axis.position}
                </TableCell>
                {isApo && (
                  <TableCell
                    align='right'
                    sx={{ color: getValueColor(isCurrent('tcc.TCCPos')) }}
                  >
                    {axis.target}
                  </TableCell>
                )}
                <TableCell>
                  <StatusBadge
                    text={axis.state}
                    color={hasCurrentState ? axis.stateColor : undefined}
                  />
                </TableCell>
                {isApo && (
                  <>
                    <TableCell sx={{ color: getValueColor(hasCurrentError) }}>
                      {hasValue(axis.errorText) ? (
                        <StatusBadge
                          text={axis.errorText}
                          color={hasCurrentError ? axis.errorColor : undefined}
                        />
                      ) : (
                        axis.errorText
                      )}
                    </TableCell>
                    <TableCell
                      sx={{
                        color: getValueColor(
                          isCurrent(`tcc.${axis.name}Stat`),
                          axis.status.severity
                        ),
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
