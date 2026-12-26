/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: MirrorStatus.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import type { Keyword } from 'renderer/api';
import {
  BosonHeader,
  getValueColor,
  ObservatoryWindow,
  Panel,
  StatusBadge,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import FocusPanel from './FocusPanel';
import {
  formatValues,
  getMirrorState,
  MIRROR_KEYWORDS,
  type MirrorKeyword,
} from './mirror';

const ORIENTATION_HEADERS = [
  'Piston (μm)',
  'X tilt (″)',
  'Y tilt (″)',
  'X trans (μm)',
  'Y trans (μm)',
];
const ORIENTATION_ROWS: [string, MirrorKeyword][] = [
  ['M1 measured', 'tcc.PrimOrient'],
  ['M1 desired', 'tcc.PrimDesOrient'],
  ['M2 measured', 'tcc.SecOrient'],
  ['M2 desired', 'tcc.SecDesOrient'],
];

const ACTUATORS = ['A', 'B', 'C', 'D', 'E', 'F'];
// The primary mirror has six actuators, and the secondary one five.
const ACTUATOR_ROWS: [string, MirrorKeyword, number][] = [
  ['M1 measured', 'tcc.PrimEncMount', 6],
  ['M1 desired', 'tcc.PrimDesEncMount', 6],
  ['M1 commanded', 'tcc.PrimCmdMount', 6],
  ['M2 measured', 'tcc.SecEncMount', 5],
  ['M2 desired', 'tcc.SecDesEncMount', 5],
  ['M2 commanded', 'tcc.SecCmdMount', 5],
];

/** The same in the tables of values, so that their first columns are aligned. */
const LABEL_WIDTH = 115;

interface ValueTableProps {
  headers: string[];
  rows: { label: string; values: string[]; current: boolean }[];
}

function ValueTable({ headers, rows }: ValueTableProps) {
  return (
    <Table
      sx={{
        tableLayout: 'fixed',
        '& td, & th': { whiteSpace: 'nowrap', px: 0.75 },
        // In capitals μm would read as mm.
        '& th': { textTransform: 'none' },
      }}
    >
      <TableHead>
        <TableRow>
          <TableCell sx={{ width: LABEL_WIDTH }} />
          {headers.map((header) => (
            <TableCell key={header} align='right'>
              {header}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.label}>
            <TableCell sx={{ color: 'text.secondary' }}>{row.label}</TableCell>
            {headers.map((header, index) => (
              <TableCell
                key={header}
                align='right'
                sx={{ color: getValueColor(row.current) }}
              >
                {/* The mirror does not have that actuator. */}
                {row.values[index] ?? '-'}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function StateRow({ name, keyword }: { name: string; keyword?: Keyword }) {
  const current = useIsCurrent()(keyword);
  const state = getMirrorState(keyword, current);
  const color = getValueColor(current);

  return (
    <TableRow>
      <TableCell sx={{ color: 'text.secondary' }}>{name}</TableCell>
      <TableCell>
        <StatusBadge text={state.text} color={state.color} />
      </TableCell>
      <TableCell align='right' sx={{ color }}>
        {state.iterations}
      </TableCell>
      <TableCell align='right' sx={{ color }}>
        {state.remaining}
      </TableCell>
      <TableCell>
        {/* In the row, so that the height of the window does not change. */}
        {state.active && (
          // A new bar for each iteration, so that it does not go backwards.
          <LinearProgress
            key={state.iteration}
            variant='determinate'
            value={state.percent}
            aria-label={`${name} progress`}
          />
        )}
      </TableCell>
    </TableRow>
  );
}

function MirrorStatusView() {
  const keywords = useKeywords(MIRROR_KEYWORDS);
  const isCurrent = useIsCurrent();
  const getRow = (
    label: string,
    name: MirrorKeyword,
    length: number,
    decimals: number
  ) => ({
    label,
    values: formatValues(keywords[name], length, decimals, true),
    current: isCurrent(keywords[name]),
  });

  return (
    <>
      <BosonHeader>
        <WindowTitle>Mirror status</WindowTitle>
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack spacing={1.5}>
          <Panel title='State' flush>
            <Table sx={{ tableLayout: 'fixed' }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: 75 }}>Mirror</TableCell>
                  <TableCell sx={{ width: 125 }}>State</TableCell>
                  <TableCell align='right' sx={{ width: 90 }}>
                    Iteration
                  </TableCell>
                  <TableCell align='right' sx={{ width: 100 }}>
                    Time left
                  </TableCell>
                  <TableCell>Progress</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                <StateRow name='M1' keyword={keywords['tcc.PrimState']} />
                <StateRow name='M2' keyword={keywords['tcc.SecState']} />
              </TableBody>
            </Table>
          </Panel>
          <FocusPanel />
          <Panel title='Orientation' flush>
            <ValueTable
              headers={ORIENTATION_HEADERS}
              rows={ORIENTATION_ROWS.map(([label, name]) =>
                getRow(label, name, 5, 2)
              )}
            />
          </Panel>
          <Panel title='Actuators' note='microsteps' flush>
            <ValueTable
              headers={ACTUATORS}
              rows={ACTUATOR_ROWS.map(([label, name, length]) =>
                getRow(label, name, length, 0)
              )}
            />
          </Panel>
        </Stack>
      </WindowContent>
    </>
  );
}

/** At LCO the TCC only reports the position and state of the secondary mirror. */
export default function MirrorStatus() {
  return (
    <ObservatoryWindow title='Mirror status' observatory='APO'>
      <MirrorStatusView />
    </ObservatoryWindow>
  );
}
