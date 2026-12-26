/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: Overview.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import React from 'react';
import type { Keyword } from 'renderer/api';
import {
  Field,
  getValueColor,
  Panel,
  StatusBadge,
  Value,
} from 'renderer/components';
import { formatLoadedId, NOT_APPLICABLE } from 'renderer/fpsStatus';
import { useAngleFormat } from 'renderer/hooks';
import { getFlag, getNumber } from 'renderer/keywords';
import { formatCoordinate } from 'renderer/tcc';
import {
  type ConfigurationData,
  countCartons,
  countFibres,
  type Fibre,
} from './fibres';
import { formatFixed } from './format';

/** The time for which the coordinates were calculated, to the minute. */
function formatDate(date: number | undefined) {
  if (date === undefined) return '?';
  return `${new Date(date).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

interface SummaryProps {
  id: number;
  /** Not known until the file is available. */
  data: ConfigurationData | undefined;
  loaded: Keyword | undefined;
  current: boolean;
}

/** What jaeger sends when it loads a configuration, and the header of its file. */
export function Summary({ id, data, loaded, current }: SummaryProps) {
  const format = useAngleFormat();
  const header = data?.header;

  // `jaeger.configuration_loaded` can be missing, or be of a previous configuration.
  const values = getNumber(loaded) === id ? loaded : undefined;
  const getLoaded = (index: number) => {
    const value = getNumber(values, index);
    return value !== undefined && value > -998 ? value : undefined;
  };
  // The file always has them, unless the configuration does not have a design.
  const getMissingId = (name: 'design' | 'field') =>
    !values && header ? NOT_APPLICABLE : formatLoadedId(values, name);
  const coordinate = (value: number | undefined, axis: string) =>
    value === undefined ? '?' : formatCoordinate(value, axis, format).text;
  const degrees = (value: number | undefined) =>
    value === undefined ? '?' : `${value.toFixed(1)}°`;

  const isCloned = header?.clonedFrom !== undefined || getFlag(values, 9);
  const fields: [string, string | number][] = [
    ['Design', header?.design ?? getMissingId('design')],
    ['Field', header?.field ?? getMissingId('field')],
    ['RA', coordinate(header?.ra ?? getLoaded(3), 'RA')],
    ['Dec', coordinate(header?.dec ?? getLoaded(4), 'Dec')],
    ['Position angle', degrees(header?.positionAngle ?? getLoaded(5))],
    ['Altitude', degrees(getLoaded(6))],
    ['Azimuth', degrees(getLoaded(7))],
    ['Epoch', formatDate(header?.date)],
    ['Focal scale', formatFixed(header?.scale, 6)],
    ['Robostrategy', header?.run ?? '?'],
  ];
  if (header?.clonedFrom !== undefined) {
    fields.push(['Cloned from', header.clonedFrom]);
  }
  if (header?.parent !== undefined) {
    fields.push(['Dither of', header.parent]);
    fields.push(['Dither radius', `${formatFixed(header.ditherRadius, 2)} ″`]);
  }

  return (
    <Panel
      title={`Configuration ${id}`}
      actions={
        <Stack direction='row' spacing={0.5}>
          {isCloned && (
            <StatusBadge
              text='Cloned'
              color={current ? 'warning' : undefined}
            />
          )}
          {header?.parent !== undefined && <StatusBadge text='Dither' />}
        </Stack>
      }
    >
      {fields.map(([label, value]) => (
        <Field key={label} label={label}>
          <Value current={current}>{value}</Value>
        </Field>
      ))}
    </Panel>
  );
}

interface FibresProps {
  data: ConfigurationData;
  current: boolean;
}

/** How many fibres of each kind there are, for both instruments. */
export function Fibres({ data, current }: FibresProps) {
  const [boss, apogee] = React.useMemo(
    () => [
      countFibres(data.fibres, 'BOSS'),
      countFibres(data.fibres, 'APOGEE'),
    ],
    [data]
  );
  return (
    <Panel title='Fibres' flush>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell />
            <TableCell align='right'>BOSS</TableCell>
            <TableCell align='right'>APOGEE</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {boss.map(({ label, count, isProblem }, index) => (
            <TableRow key={label}>
              <TableCell sx={{ color: 'text.secondary' }}>{label}</TableCell>
              {[count, apogee[index].count].map((value, column) => (
                <TableCell
                  key={column}
                  align='right'
                  sx={{
                    color: getValueColor(
                      current,
                      isProblem && value > 0 ? 'warning' : 'normal'
                    ),
                  }}
                >
                  {value}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}

interface CartonsProps {
  /** Those of the instrument that is shown. */
  fibres: readonly Fibre[];
  selected: string | null;
  onSelect: (carton: string | null) => void;
}

/** The cartons of the targets. Click on one to see only its targets. */
export function Cartons({ fibres, selected, onSelect }: CartonsProps) {
  const cartons = React.useMemo(() => countCartons(fibres), [fibres]);
  if (cartons.length === 0) return null;
  return (
    <Panel title='Cartons' note={cartons.length} flush>
      <Table>
        <TableBody>
          {cartons.map(({ carton, count }) => {
            const isSelected = carton === selected;
            const toggle = () => onSelect(isSelected ? null : carton);
            return (
              <TableRow
                key={carton}
                hover
                selected={isSelected}
                tabIndex={0}
                aria-selected={isSelected}
                onClick={toggle}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') toggle();
                }}
                sx={{ cursor: 'pointer' }}
              >
                <TableCell
                  sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}
                >
                  {carton}
                </TableCell>
                <TableCell align='right'>{count}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Panel>
  );
}

export function Versions({ data }: { data: ConfigurationData }) {
  return (
    <Panel title='Versions'>
      {data.header.versions.map(({ name, version }) => (
        <Stack
          key={name}
          direction='row'
          spacing={2}
          sx={{
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: 24,
          }}
        >
          <Typography
            variant='body2'
            color='textSecondary'
            noWrap
            sx={{ flexShrink: 0 }}
          >
            {name}
          </Typography>
          {/* Those of development versions can be long. */}
          <Tooltip title={version}>
            <Box
              tabIndex={0}
              sx={{
                minWidth: 0,
                overflowX: 'auto',
                whiteSpace: 'nowrap',
                scrollbarWidth: 'none',
              }}
            >
              <Value>{version}</Value>
            </Box>
          </Tooltip>
        </Stack>
      ))}
    </Panel>
  );
}
