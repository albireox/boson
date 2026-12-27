/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: TelescopeBar.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, LinearProgress, Stack, Typography } from '@mui/material';
import { Square } from 'lucide-react';
import type { Keyword } from 'renderer/api';
import { StatusBadge, Value } from 'renderer/components';
import {
  useAngleFormat,
  useFeedback,
  useIsCurrent,
  useNow,
} from 'renderer/hooks';
import {
  getAxes,
  getNetPosition,
  getSlew,
  getSlewProgress,
  hasValue,
} from 'renderer/tcc';
import { getTelescopeState } from './telescope';
import { STOP_COMMAND } from './target';

export const TELESCOPE_KEYWORDS = [
  'tcc.AxePos',
  'tcc.AxisCmdState',
  'tcc.AxisErrCode',
  'tcc.ObjName',
  'tcc.ObjNetPos',
  'tcc.ObjSys',
  'tcc.SlewDuration',
  'tcc.SlewEnd',
  'tcc.TCCPos',
] as const;

interface ItemProps {
  label: string;
  value: string;
  unit?: string;
  current: boolean;
}

function Item({ label, value, unit = '', current }: ItemProps) {
  return (
    <Stack direction='row' spacing={0.75} sx={{ alignItems: 'baseline' }}>
      <Typography variant='caption' color='textSecondary'>
        {label}
      </Typography>
      <Value current={current} sx={{ whiteSpace: 'nowrap' }}>
        {hasValue(value) ? `${value}${unit}` : value}
      </Value>
    </Stack>
  );
}

interface TelescopeBarProps {
  keywords: Record<string, Keyword | undefined>;
  observatory: string;
  /** Called before stopping the telescope. */
  onStop?: () => void;
}

/** Where the telescope is, and a button to stop it. Always visible. */
export default function TelescopeBar({
  keywords,
  observatory,
  onStop,
}: TelescopeBarProps) {
  const isCurrent = useIsCurrent();
  const { send } = useFeedback();

  const states = keywords['tcc.AxisCmdState'];
  const state = getTelescopeState(states);
  const position = getNetPosition(keywords, useAngleFormat());
  const slew = getSlew(keywords);
  const isSlewing = slew.visible && isCurrent(states);
  const now = useNow(isSlewing ? 200 : null);
  const { percent, remaining } = getSlewProgress(
    (now - slew.start) / 1000,
    slew.duration
  );
  const isPositionCurrent = isCurrent(keywords['tcc.ObjNetPos']);

  return (
    <Stack
      direction='row'
      spacing={2}
      component='section'
      aria-label='Telescope'
      sx={{
        position: 'relative',
        flexShrink: 0,
        alignItems: 'center',
        minHeight: 60,
        px: 2,
        py: 1,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Stack
        direction='row'
        useFlexGap
        sx={{
          flexGrow: 1,
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 2,
          rowGap: 0.5,
          minWidth: 0,
        }}
      >
        <StatusBadge
          text={isSlewing ? `Slewing: ${remaining} s` : state.text}
          color={isCurrent(states) ? state.color : undefined}
        />
        {position.labels[0] !== '' && (
          <>
            <Item
              label={position.labels[0]}
              value={position.pos1.text}
              current={isPositionCurrent}
            />
            <Item
              label={position.labels[1]}
              value={position.pos2.text}
              current={isPositionCurrent}
            />
          </>
        )}
        {getAxes(keywords).map((axis) => (
          <Item
            key={axis.name}
            label={axis.name}
            value={axis.position}
            unit='°'
            current={isCurrent(keywords['tcc.AxePos'])}
          />
        ))}
      </Stack>
      {/* The TCC at LCO does not have a command to stop the telescope. */}
      {observatory !== 'LCO' && (
        <Button
          variant='contained'
          color='error'
          startIcon={<Square size={14} />}
          sx={{ flexShrink: 0 }}
          onClick={() => {
            onStop?.();
            void send(STOP_COMMAND, { showFailure: true });
          }}
        >
          Stop
        </Button>
      )}
      {isSlewing && (
        <LinearProgress
          variant='determinate'
          aria-label='Slew progress'
          value={percent}
          // It is not one of the items separated by the stack.
          style={{ margin: 0 }}
          sx={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
        />
      )}
    </Stack>
  );
}
