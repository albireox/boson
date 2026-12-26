/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: OffsetPanel.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { Move } from 'lucide-react';
import React from 'react';
import {
  CommandButton,
  CommandText,
  getValueColor,
  Panel,
  SegmentedControl,
} from 'renderer/components';
import { useIsCurrent, useObservatory, useTccKeywords } from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';
import HistoryMenu from './HistoryMenu';
import Input from './Input';
import {
  DEFAULT_OFFSET,
  getAxes,
  getCurrentOffset,
  getOffset,
  getOffsetTypes,
  type Offset,
  OFFSET_KEYWORDS,
  type OffsetMode,
  type OffsetType,
} from './offset';
import useHistory from './useHistory';
import useWarnings from './useWarnings';

const MODES = { relative: 'Relative', absolute: 'Absolute' };

interface OffsetPanelProps {
  /** Names of the coordinates of the current target. */
  labels: [string, string];
}

export default function OffsetPanel({ labels }: OffsetPanelProps) {
  const observatory = useObservatory();
  const isCurrent = useIsCurrent();
  const askWarnings = useWarnings();
  // The command that is running, since the form can change in the meantime.
  const [sent, setSent] = React.useState<string | null>(null);
  const keywords = useTccKeywords(OFFSET_KEYWORDS);
  const [offset, setOffset] = React.useState(DEFAULT_OFFSET);
  const [history, addToHistory] = useHistory(
    `offset.history.${observatory}`,
    DEFAULT_OFFSET
  );
  const change = (values: Partial<Offset>) =>
    setOffset((current) => ({ ...current, ...values }));

  const isApo = observatory !== 'LCO';
  const { type } = offset;
  const types = getOffsetTypes(observatory);
  const info = types.find((item) => item.type === type) ?? types[0];
  const axes = getAxes(type, labels);
  const unit = type === 'rotator' ? '°' : '″';

  const angle = keywords['tcc.ObjInstAng'];
  const { errors, values, problem, command } = getOffset(
    offset,
    observatory,
    // With an old angle the offset would be in the wrong direction.
    isCurrent(angle) ? getNumber(angle) : undefined
  );

  const now = getCurrentOffset(type, keywords);
  const areCurrent = isCurrent(
    keywords[
      type === 'rotator'
        ? 'tcc.RotPos'
        : type === 'boresight'
          ? 'tcc.Boresight'
          : 'tcc.ObjArcOff'
    ]
  );
  const format = (value: number | undefined) =>
    value === undefined ? '?' : `${value.toFixed(2)}${unit}`;

  const before = async () => {
    if (!command) return null;
    const proceed = await askWarnings({
      title: 'Offset the telescope?',
      accept: 'Offset',
      command,
    });
    if (proceed) {
      setSent(command);
      const amounts = values.map((value) => `${value}${unit}`).join(', ');
      const mode = isApo ? ` · ${MODES[offset.mode]}` : '';
      addToHistory({ label: `${info.label} ${amounts}${mode}`, value: offset });
    }
    return proceed;
  };

  return (
    <Panel title='Offset' fill>
      <Stack spacing={1.5} sx={{ minHeight: '100%' }}>
        <TextField
          select
          label='Type'
          value={info.type}
          onChange={(event) =>
            // The units, or the directions, are different.
            change({ type: event.target.value as OffsetType, x: '', y: '' })
          }
          slotProps={{ select: { renderValue: () => info.label } }}
        >
          {types.map((item) => (
            <MenuItem
              key={item.type}
              value={item.type}
              sx={{ display: 'block' }}
            >
              {item.label}
              <Typography
                variant='body2'
                component='div'
                color='textSecondary'
                sx={{ whiteSpace: 'normal' }}
              >
                {item.description}
              </Typography>
            </MenuItem>
          ))}
        </TextField>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 1.5,
            alignItems: 'start',
          }}
        >
          {axes.map((axis, index) => {
            const name = index === 0 ? 'x' : 'y';
            return (
              <Input
                key={name}
                label={axis}
                value={offset[name]}
                onChange={(value) => change({ [name]: value })}
                error={errors[name]}
                unit={unit}
                placeholder='0'
                title={
                  type === 'rotator'
                    ? undefined
                    : 'In arcseconds, or arcminutes and arcseconds such as 1:30'
                }
              />
            );
          })}
        </Box>
        {isApo && (
          <>
            <SegmentedControl
              label='Mode'
              options={MODES}
              value={offset.mode}
              onChange={(mode) => change({ mode: mode as OffsetMode })}
            />
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell />
                  <TableCell align='right'>Now</TableCell>
                  <TableCell align='right'>After</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {axes.map((axis, index) => {
                  const start = now?.[index];
                  const after =
                    offset.mode === 'absolute'
                      ? values[index]
                      : start === undefined
                        ? undefined
                        : start + values[index];
                  return (
                    <TableRow key={axis}>
                      <TableCell sx={{ color: 'text.secondary' }}>
                        {axis}
                      </TableCell>
                      <TableCell
                        align='right'
                        sx={{ color: getValueColor(areCurrent) }}
                      >
                        {format(start)}
                      </TableCell>
                      <TableCell
                        align='right'
                        sx={{ color: getValueColor(areCurrent) }}
                      >
                        {command ? format(after) : '-'}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </>
        )}
        {/* At the bottom, as in the other panel, which can be taller. */}
        <Stack spacing={1.5} sx={{ flexGrow: 1, justifyContent: 'flex-end' }}>
          <CommandText
            label='Offset command'
            command={sent ?? command}
            placeholder='Write the offset to see the command'
          />
          {!sent && problem && (
            <Typography variant='body2' sx={{ color: 'error.main' }}>
              {problem}
            </Typography>
          )}
          <Stack direction='row' spacing={1}>
            <CommandButton
              variant='contained'
              startIcon={<Move size={15} />}
              command={() => sent ?? command ?? ''}
              before={before}
              disabled={!command && !sent}
              onStateChange={(state) => {
                if (state !== 'running') setSent(null);
              }}
            >
              Offset
            </CommandButton>
            <Button onClick={() => change({ x: '', y: '' })}>Clear</Button>
            <HistoryMenu items={history} onSelect={setOffset} />
          </Stack>
        </Stack>
      </Stack>
    </Panel>
  );
}
