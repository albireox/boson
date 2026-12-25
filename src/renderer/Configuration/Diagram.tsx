/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: Diagram.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Paper, Popper, Stack, Typography } from '@mui/material';
import type { CSSObject, Theme } from '@mui/material/styles';
import React from 'react';
import { ToneSwatch } from 'renderer/components';
import { getToneStyle } from 'renderer/components/ToneSwatch';
import {
  type Fibre,
  FIBRE_STATES,
  type FibreState,
  getTargetType,
  type TargetType,
} from './fibres';
import TargetDetails from './TargetDetails';

/** Half of the size of the diagram, in mm. The robots reach about 325. */
const LIMIT = 335;

const STATES = Object.keys(FIBRE_STATES) as FibreState[];

/** The centre is at the origin. The size is in mm. */
const SHAPES: Record<TargetType, string> = {
  science: 'M-6.5 0A6.5 6.5 0 1 0 6.5 0A6.5 6.5 0 1 0 -6.5 0Z',
  standard: 'M0 -8.5L8.5 0L0 8.5L-8.5 0Z',
  sky: 'M-5 -5H5V5H-5Z',
};
const UNASSIGNED = 'M-2.5 0A2.5 2.5 0 1 0 2.5 0A2.5 2.5 0 1 0 -2.5 0Z';

const TYPE_LABELS: Record<TargetType, string> = {
  science: 'Science',
  standard: 'Standard',
  sky: 'Sky',
};

function getStyles(theme: Theme): CSSObject {
  return {
    display: 'block',
    width: '100%',
    height: '100%',
    '& .wok': {
      fill: 'none',
      stroke: theme.palette.divider,
      strokeWidth: 1.25,
    },
    '& .cell': { fill: 'transparent' },
    '& .shape': { strokeWidth: 1.5 },
    '& .dimmed': { opacity: 0.15 },
    '& [data-index]:hover .shape': {
      stroke: theme.palette.text.primary,
      strokeWidth: 2.5,
    },
    ...Object.fromEntries(
      STATES.map((state) => [
        `& .${state}`,
        getToneStyle(theme, FIBRE_STATES[state].tone),
      ])
    ),
  };
}

interface DiagramProps {
  /** All those of an instrument. */
  fibres: readonly Fibre[];
  /** The rest are dimmed. */
  selected: ReadonlySet<Fibre>;
}

/** The fibres in the focal plane as seen from above, as in the FPS window. */
export default function Diagram({ fibres, selected }: DiagramProps) {
  const [hover, setHover] = React.useState<{
    fibre: Fibre;
    element: Element;
  } | null>(null);
  // It may not be in the new configuration, or be of the other instrument.
  const hovered = hover && fibres.includes(hover.fibre) ? hover : null;

  const handlePointerOver = (event: React.PointerEvent) => {
    const element = (event.target as Element).closest('[data-index]');
    const fibre = fibres[Number(element?.getAttribute('data-index') ?? NaN)];
    setHover(element && fibre ? { fibre, element } : null);
  };

  const shapes = React.useMemo(
    () =>
      fibres.map((fibre, index) => {
        if (!Number.isFinite(fibre.x) || !Number.isFinite(fibre.y)) return null;
        const { state, isAssigned } = fibre;
        return (
          <g
            key={fibre.positioner}
            data-index={index}
            transform={`translate(${fibre.x.toFixed(1)} ${(-fibre.y).toFixed(1)})`}
            className={selected.has(fibre) ? undefined : 'dimmed'}
          >
            <circle className='cell' r={9} />
            <path
              className={`shape ${state}`}
              d={isAssigned ? SHAPES[getTargetType(fibre)] : UNASSIGNED}
            />
          </g>
        );
      }),
    [fibres, selected]
  );

  return (
    <Stack sx={{ height: '100%', minHeight: 0 }}>
      <Box sx={{ flexGrow: 1, minHeight: 0 }}>
        <Box
          component='svg'
          role='img'
          aria-label='Diagram of the targets'
          viewBox={`${-LIMIT} ${-LIMIT} ${2 * LIMIT} ${2 * LIMIT}`}
          onPointerOver={handlePointerOver}
          onPointerLeave={() => setHover(null)}
          sx={getStyles}
        >
          <circle className='wok' r={LIMIT - 2} />
          {shapes}
        </Box>
      </Box>
      <Stack
        direction='row'
        sx={{
          flexWrap: 'wrap',
          justifyContent: 'center',
          columnGap: 2,
          rowGap: 0.25,
          pt: 1,
        }}
      >
        {STATES.map((state) => {
          const { label, tone } = FIBRE_STATES[state];
          return (
            <Stack
              key={state}
              direction='row'
              spacing={0.75}
              sx={{ alignItems: 'center' }}
            >
              <ToneSwatch tone={tone} />
              <Typography variant='body2' color='textSecondary'>
                {label}
              </Typography>
            </Stack>
          );
        })}
        {(Object.keys(SHAPES) as TargetType[]).map((type) => (
          <Stack
            key={type}
            direction='row'
            spacing={0.75}
            sx={{ alignItems: 'center' }}
          >
            <Box
              component='svg'
              aria-hidden
              viewBox='-10 -10 20 20'
              sx={(theme) => ({
                width: 14,
                height: 14,
                fill: 'none',
                stroke: theme.palette.text.secondary,
                strokeWidth: 2,
              })}
            >
              <path d={SHAPES[type]} />
            </Box>
            <Typography variant='body2' color='textSecondary'>
              {TYPE_LABELS[type]}
            </Typography>
          </Stack>
        ))}
      </Stack>

      <Popper
        open={hovered !== null}
        anchorEl={hovered?.element}
        placement='right'
        modifiers={[{ name: 'offset', options: { offset: [0, 12] } }]}
        sx={{ zIndex: 'tooltip', pointerEvents: 'none' }}
      >
        <Paper variant='outlined' sx={{ p: 1.25, maxWidth: 320 }}>
          {hovered && <TargetDetails fibre={hovered.fibre} />}
        </Paper>
      </Popper>
    </Stack>
  );
}
