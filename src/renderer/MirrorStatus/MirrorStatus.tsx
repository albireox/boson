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
  Tooltip,
} from '@mui/material';
import { RefreshCw } from 'lucide-react';
import type { Keyword } from 'renderer/api';
import {
  BosonHeader,
  CommandIconButton,
  getValueColor,
  ObservatoryWindow,
  Panel,
  type Severity,
  StatusBadge,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import FocusPanel from './FocusPanel';
import {
  formatValues,
  getActuatorStatus,
  getController,
  getMirrorState,
  type Mirror,
  MIRROR_KEYWORDS,
  type MirrorKeyword,
  STATUS_COMMAND,
} from './mirror';

const ORIENTATION_HEADERS = [
  'Piston (μm)',
  'X tilt (″)',
  'Y tilt (″)',
  'X trans (μm)',
  'Y trans (μm)',
];
const ORIENTATION_ROWS: [Mirror, string, MirrorKeyword][] = [
  ['M1', 'measured', 'tcc.PrimOrient'],
  ['M1', 'desired', 'tcc.PrimDesOrient'],
  ['M2', 'measured', 'tcc.SecOrient'],
  ['M2', 'desired', 'tcc.SecDesOrient'],
];

const ACTUATORS = ['A', 'B', 'C', 'D', 'E', 'F'];
/** The primary mirror has six actuators, and the secondary one five. */
const ACTUATOR_COUNTS = { M1: 6, M2: 5 };
const ACTUATOR_ROWS: [Mirror, string, MirrorKeyword][] = [
  ['M1', 'measured', 'tcc.PrimEncMount'],
  ['M1', 'desired', 'tcc.PrimDesEncMount'],
  ['M1', 'commanded', 'tcc.PrimCmdMount'],
  // In the last iteration of a move.
  ['M1', 'error', 'tcc.PrimMountErr'],
  ['M1', 'status', 'tcc.PrimStatus'],
  ['M2', 'measured', 'tcc.SecEncMount'],
  ['M2', 'desired', 'tcc.SecDesEncMount'],
  ['M2', 'commanded', 'tcc.SecCmdMount'],
  ['M2', 'error', 'tcc.SecMountErr'],
  ['M2', 'status', 'tcc.SecStatus'],
];

/** The same in the tables of values, so that their first columns are aligned. */
const LABEL_WIDTH = 115;

interface Cell {
  text: string;
  severity?: Severity;
  tooltip?: string;
}

interface Row {
  label: string;
  cells: Cell[];
  current: boolean;
}

interface ValueTableProps {
  headers: string[];
  rows: Row[];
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
            {headers.map((header, index) => {
              // The mirror does not have that actuator.
              const cell = row.cells[index] ?? { text: '-' };
              return (
                <Tooltip key={header} title={cell.tooltip} describeChild>
                  <TableCell
                    align='right'
                    sx={{ color: getValueColor(row.current, cell.severity) }}
                  >
                    {cell.text}
                  </TableCell>
                </Tooltip>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

interface StateRowProps {
  name: Mirror;
  keyword?: Keyword;
  connection?: Keyword;
}

function StateRow({ name, keyword, connection }: StateRowProps) {
  const isCurrent = useIsCurrent();
  const isConnectionCurrent = isCurrent(connection);
  const controller = getController(connection, name, isConnectionCurrent);
  const current = isCurrent(keyword) && !controller.isDisconnected;
  const state = getMirrorState(keyword, current);
  const color = getValueColor(current);

  return (
    <TableRow>
      <TableCell sx={{ color: 'text.secondary' }}>{name}</TableCell>
      <TableCell
        sx={{ color: getValueColor(isConnectionCurrent, controller.severity) }}
      >
        {controller.text}
      </TableCell>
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
  const connection = keywords['tcc.mirrorConnState'];
  const isMirrorCurrent = (mirror: Mirror, keyword: Keyword | undefined) =>
    isCurrent(keyword) &&
    !getController(connection, mirror, isCurrent(connection)).isDisconnected;

  const getRow = (
    mirror: Mirror,
    label: string,
    name: MirrorKeyword,
    length: number,
    decimals: number
  ): Row => ({
    label: `${mirror} ${label}`,
    cells:
      label === 'status'
        ? getActuatorStatus(keywords[name], length).map((status) => ({
            text: status.text,
            severity: status.severity,
            tooltip: status.problems.join('. '),
          }))
        : formatValues(keywords[name], length, decimals, true).map((text) => ({
            text,
          })),
    current: isMirrorCurrent(mirror, keywords[name]),
  });

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Mirror status</WindowTitle>
        <CommandIconButton
          Icon={RefreshCw}
          label='Update the status'
          runningLabel='Updating the status'
          command={STATUS_COMMAND}
        />
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack spacing={1.5}>
          <Panel title='State' flush>
            <Table sx={{ tableLayout: 'fixed' }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: 75 }}>Mirror</TableCell>
                  <TableCell sx={{ width: 130 }}>Controller</TableCell>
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
                <StateRow
                  name='M1'
                  keyword={keywords['tcc.PrimState']}
                  connection={connection}
                />
                <StateRow
                  name='M2'
                  keyword={keywords['tcc.SecState']}
                  connection={connection}
                />
              </TableBody>
            </Table>
          </Panel>
          <FocusPanel />
          <Panel title='Orientation' flush>
            <ValueTable
              headers={ORIENTATION_HEADERS}
              rows={ORIENTATION_ROWS.map(([mirror, label, name]) =>
                getRow(mirror, label, name, 5, 2)
              )}
            />
          </Panel>
          <Panel title='Actuators' note='microsteps' flush>
            <ValueTable
              headers={ACTUATORS}
              rows={ACTUATOR_ROWS.map(([mirror, label, name]) =>
                getRow(mirror, label, name, ACTUATOR_COUNTS[mirror], 0)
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
