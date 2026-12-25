/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: MirrorStatus.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { Keyword } from 'renderer/api';
import {
  BosonHeader,
  ObservatoryWindow,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { useKeywords } from 'renderer/hooks';
import {
  formatValues,
  MIRROR_KEYWORDS,
  type MirrorKeyword,
  parseMirrorState,
} from './mirror';

type Keywords = Record<MirrorKeyword, Keyword | undefined>;

const ORIENTATION_HEADERS = [
  'Piston (μm)',
  'X tilt (")',
  'Y tilt (")',
  'X trans (μm)',
  'Y trans (μm)',
];
const ORIENTATION_ROWS: [string, MirrorKeyword][] = [
  ['Prim orient', 'tcc.PrimOrient'],
  ['Prim des', 'tcc.PrimDesOrient'],
  ['Sec orient', 'tcc.SecOrient'],
  ['Sec des', 'tcc.SecDesOrient'],
];

const MOUNT_HEADERS = ['A', 'B', 'C', 'D', 'E', 'F'].map(
  (actuator) => `${actuator} (steps)`
);
// The primary mirror has six actuators, and the secondary one five.
const MOUNT_ROWS: [string, MirrorKeyword, number][] = [
  ['Prim enc', 'tcc.PrimEncMount', 6],
  ['Prim des enc', 'tcc.PrimDesEncMount', 6],
  ['Prim cmd', 'tcc.PrimCmdMount', 6],
  ['Sec enc', 'tcc.SecEncMount', 5],
  ['Sec des enc', 'tcc.SecDesEncMount', 5],
  ['Sec cmd', 'tcc.SecCmdMount', 5],
];

interface ValueTableProps {
  title: string;
  headers: string[];
  rows: { label: string; values: string[] }[];
}

function ValueTable({ title, headers, rows }: ValueTableProps) {
  return (
    <TableContainer>
      <Table
        sx={{
          '& td, & th': { whiteSpace: 'nowrap' },
          // In capitals μm would read as mm.
          '& th': { textTransform: 'none' },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 130 }}>{title}</TableCell>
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
              <TableCell>{row.label}</TableCell>
              {headers.map((header, index) => (
                <TableCell key={header} align='right'>
                  {row.values[index]}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function MirrorState({ title, keyword }: { title: string; keyword?: Keyword }) {
  const mirror = parseMirrorState(keyword);
  const iterations =
    mirror.maxIteration > 0
      ? `${mirror.iteration}/${mirror.maxIteration}`
      : null;

  return (
    <Box>
      <Stack direction='row' sx={{ justifyContent: 'space-between', gap: 1 }}>
        <Typography variant='body2'>
          {title} state: {mirror.state}
        </Typography>
        <Typography variant='caption' color='textSecondary'>
          {mirror.active
            ? [`${mirror.remaining}s remaining`, iterations]
                .filter(Boolean)
                .join(' • ')
            : iterations}
        </Typography>
      </Stack>
      {mirror.active && (
        // A new bar for each iteration, so that it does not go backwards.
        <LinearProgress
          key={mirror.iteration}
          variant='determinate'
          value={mirror.progress}
          aria-label={`${title} progress`}
        />
      )}
    </Box>
  );
}

function MirrorStatusView() {
  const keywords: Keywords = useKeywords(MIRROR_KEYWORDS);

  return (
    <>
      <BosonHeader>
        <WindowTitle>Mirror status</WindowTitle>
      </BosonHeader>
      <WindowContent sx={{ p: 1 }}>
        <Stack spacing={2}>
          <ValueTable
            title='Orientation'
            headers={ORIENTATION_HEADERS}
            rows={ORIENTATION_ROWS.map(([label, name]) => ({
              label,
              values: formatValues(keywords[name], 5, 2),
            }))}
          />
          <Stack spacing={1} sx={{ px: 1.25 }}>
            <MirrorState title='Prim' keyword={keywords['tcc.PrimState']} />
            <MirrorState title='Sec' keyword={keywords['tcc.SecState']} />
          </Stack>
          <ValueTable
            title='Mount'
            headers={MOUNT_HEADERS}
            rows={MOUNT_ROWS.map(([label, name, length]) => ({
              label,
              values: formatValues(keywords[name], length, 0),
            }))}
          />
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
