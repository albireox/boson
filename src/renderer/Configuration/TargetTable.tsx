/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: TargetTable.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Paper,
  Popper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
} from '@mui/material';
import React from 'react';
import { getValueColor } from 'renderer/components';
import { isProblem } from 'renderer/components/tones';
import { useAngleFormat } from 'renderer/hooks';
import { type AngleFormat, formatCoordinate } from 'renderer/tcc';
import {
  type Fibre,
  FIBRE_STATES,
  type Order,
  type SortColumn,
  sortFibres,
} from './fibres';
import ColumnsBox from './ColumnsBox';
import { formatPositioner } from './format';

const COLUMNS: { column: SortColumn; text: string; isNumber?: boolean }[] = [
  { column: 'positioner', text: 'Robot' },
  { column: 'fibre', text: 'Fibre', isNumber: true },
  { column: 'state', text: 'State' },
  { column: 'category', text: 'Category' },
  { column: 'carton', text: 'Carton' },
  { column: 'ra', text: 'RA', isNumber: true },
  { column: 'dec', text: 'Dec', isNumber: true },
  { column: 'gMag', text: 'G', isNumber: true },
  { column: 'hMag', text: 'H', isNumber: true },
];

interface RowProps {
  fibre: Fibre;
  raUnits: AngleFormat['raUnits'];
  angleStyle: AngleFormat['style'];
}

/** There are 500, so they are only rendered again if they change. */
const Row = React.memo(function Row({ fibre, raUnits, angleStyle }: RowProps) {
  const { label, tone } = FIBRE_STATES[fibre.state];
  const format = { raUnits, style: angleStyle };
  const coordinate = (value: number | undefined, axis: string) =>
    value === undefined ? '-' : formatCoordinate(value, axis, format).text;
  return (
    <TableRow hover data-positioner={fibre.positioner}>
      <TableCell sx={{ color: 'text.secondary' }}>
        {formatPositioner(fibre.positioner)}
      </TableCell>
      <TableCell align='right'>{fibre.fibre ?? '-'}</TableCell>
      <TableCell
        sx={{
          color:
            fibre.state === 'unassigned'
              ? 'text.secondary'
              : getValueColor(true, isProblem(tone) ? tone : 'normal'),
        }}
      >
        {label}
      </TableCell>
      <TableCell>{fibre.category ?? '-'}</TableCell>
      <TableCell>{fibre.carton ?? '-'}</TableCell>
      <TableCell align='right'>{coordinate(fibre.ra, 'RA')}</TableCell>
      <TableCell align='right'>{coordinate(fibre.dec, 'Dec')}</TableCell>
      <TableCell align='right'>{fibre.gMag?.toFixed(2) ?? '-'}</TableCell>
      <TableCell align='right'>{fibre.hMag?.toFixed(2) ?? '-'}</TableCell>
    </TableRow>
  );
});

/** Time over a row before showing its box, so that it does not appear when moving. */
const HOVER_DELAY = 300;

interface Hover {
  positioner: number;
  element: Element;
}

/** The row under the pointer. If there was already one it changes without a delay. */
function useHoveredRow() {
  const [hover, setHover] = React.useState<Hover | null>(null);
  const timer = React.useRef<number | undefined>(undefined);
  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  const onPointerOver = (event: React.PointerEvent) => {
    const element = (event.target as Element).closest('[data-positioner]');
    if (!element) return;
    const positioner = Number(element.getAttribute('data-positioner'));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => setHover({ positioner, element }),
      hover ? 0 : HOVER_DELAY
    );
  };
  const onPointerLeave = () => {
    window.clearTimeout(timer.current);
    setHover(null);
  };
  return { hover, handlers: { onPointerOver, onPointerLeave } };
}

/** The targets, with everything in the file about the one under the pointer. */
export default function TargetTable({ fibres }: { fibres: readonly Fibre[] }) {
  const { raUnits, style } = useAngleFormat();
  const [order, setOrder] = React.useState<Order>({
    column: 'positioner',
    isDescending: false,
  });
  const rows = React.useMemo(() => sortFibres(fibres, order), [fibres, order]);
  const { hover, handlers } = useHoveredRow();
  const hovered = rows.find(
    ({ positioner }) => positioner === hover?.positioner
  );
  const direction = order.isDescending ? 'desc' : 'asc';

  return (
    <>
      <Table
        stickyHeader
        sx={{ '& td, & th': { px: 1, whiteSpace: 'nowrap' } }}
      >
        <TableHead>
          <TableRow>
            {COLUMNS.map(({ column, text, isNumber }) => {
              const isSelected = order.column === column;
              return (
                <TableCell
                  key={column}
                  align={isNumber ? 'right' : 'left'}
                  sortDirection={isSelected ? direction : false}
                >
                  <TableSortLabel
                    active={isSelected}
                    direction={isSelected ? direction : 'asc'}
                    onClick={() =>
                      setOrder({
                        column,
                        isDescending: isSelected && !order.isDescending,
                      })
                    }
                  >
                    {text}
                  </TableSortLabel>
                </TableCell>
              );
            })}
          </TableRow>
        </TableHead>
        <TableBody {...handlers}>
          {rows.map((fibre) => (
            <Row
              key={fibre.positioner}
              fibre={fibre}
              raUnits={raUnits}
              angleStyle={style}
            />
          ))}
        </TableBody>
      </Table>
      <Popper
        open={hovered !== undefined}
        anchorEl={hover?.element}
        placement='bottom'
        modifiers={[
          { name: 'offset', options: { offset: [0, 6] } },
          { name: 'preventOverflow', options: { altAxis: true, padding: 8 } },
        ]}
        sx={{ zIndex: 'tooltip', pointerEvents: 'none' }}
      >
        <Paper
          variant='outlined'
          sx={{ p: 1.5, width: 'min(860px, calc(100vw - 16px))' }}
        >
          {hovered && <ColumnsBox fibre={hovered} />}
        </Paper>
      </Popper>
    </>
  );
}
