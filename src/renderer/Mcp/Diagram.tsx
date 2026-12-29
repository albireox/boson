/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Diagram.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import type { CSSObject, Theme } from '@mui/material/styles';
import { getToneColor, getToneStyle } from 'renderer/components/ToneSwatch';
import type { Tone } from 'renderer/components/tones';
import { getPetalLabel, type Lamp, PETALS, type PetalState } from './status';

/** The distance between the centre and the hinges of the petals. */
const HINGE = 118;
const LAMP_TONES: Tone[] = ['reading', 'warning', 'off', 'unknown'];

/** How much of a petal is over the telescope. It is negative if it is outside. */
const SCALES: Record<PetalState, number> = {
  closed: 1,
  open: -0.42,
  moving: 0.4,
  stuck: 0.4,
  // It is not known where they are.
  noSignal: 1,
  unknown: 1,
};

/** The corners of the diagram, one for each lamp of each type. */
const CORNERS = [
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
];
const LAMP_GAP = 27;

function getStyles(theme: Theme): CSSObject {
  const { palette, typography, transitions } = theme;
  return {
    display: 'block',
    width: '100%',
    userSelect: 'none',
    '& .tube': {
      fill: palette.background.default,
      stroke: palette.text.secondary,
      strokeWidth: 1.5,
    },
    '& .mirror': { fill: palette.action.hover, stroke: palette.divider },
    '& .hole': { fill: palette.background.default, stroke: palette.divider },
    '& .vane': { stroke: palette.text.disabled, strokeWidth: 2 },
    '& .light': {
      fill: palette.reading.main,
      opacity: 0,
      transition: transitions.create('opacity', { duration: 400 }),
      '&.on': { opacity: 0.3 },
    },
    '& .petal': {
      fill: palette.background.paper,
      stroke: palette.text.secondary,
      strokeWidth: 1.25,
      strokeLinejoin: 'round',
      vectorEffect: 'non-scaling-stroke',
      transition: transitions.create('transform', { duration: 900 }),
      '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      '&.closed': { fill: palette.action.selected },
      '&.moving': { stroke: palette.info.main, strokeWidth: 2 },
      '&.stuck': { stroke: palette.warning.main, strokeWidth: 2 },
      '&.noSignal': {
        stroke: palette.warning.main,
        strokeDasharray: '4 3',
      },
      '&.unknown': { stroke: palette.text.disabled, strokeDasharray: '4 3' },
    },
    '& .number': {
      fill: palette.text.secondary,
      fontFamily: typography.fontFamilyMono,
      fontSize: 11,
      textAnchor: 'middle',
      dominantBaseline: 'central',
    },
    '& .lamp-label': {
      fill: palette.text.secondary,
      fontFamily: typography.fontFamilyMono,
      fontSize: 10,
      dominantBaseline: 'central',
    },
    ...Object.fromEntries(
      LAMP_TONES.map((tone) => [
        `& .lamp.tone-${tone}`,
        {
          ...getToneStyle(theme, tone),
          strokeWidth: 1.5,
          ...(tone === 'reading' && { fill: getToneColor(theme, tone) }),
        },
      ])
    ),
  };
}

interface DiagramProps {
  petals: readonly PetalState[];
  lamps: readonly Lamp[];
}

/** The flat field petals and lamps, as seen from above the telescope. */
export default function Diagram({ petals, lamps }: DiagramProps) {
  const halfWidth = HINGE * Math.tan(Math.PI / 8);
  const corners = PETALS.map((petal) => {
    const angle = (petal - 0.5) * (Math.PI / 4);
    const radius = HINGE / Math.cos(Math.PI / 8);
    return `${radius * Math.sin(angle)} ${-radius * Math.cos(angle)}`;
  });
  const isLit = lamps.some(({ states }) => states.includes(true));

  return (
    <Box
      component='svg'
      role='img'
      aria-label='Flat field petals and lamps'
      viewBox='-205 -182 410 364'
      sx={getStyles}
    >
      <path className='tube' d={`M${corners.join('L')}Z`} />
      <circle className='mirror' r={92} />
      <circle className='hole' r={28} />
      <path className='vane' d='M-83 -83L83 83M83 -83L-83 83' />
      <path
        className={`light${isLit ? ' on' : ''}`}
        d={`M${corners.join('L')}Z`}
      />

      {PETALS.map((petal) => {
        const state = petals[petal - 1];
        const angle = (petal - 1) * 45;
        const radians = (angle * Math.PI) / 180;
        // Over the petal, which can be inside or outside.
        const radius = state === 'open' ? HINGE + 17 : HINGE - 22;
        return (
          <g key={petal}>
            <title>{`Petal ${petal}: ${getPetalLabel(state)}`}</title>
            {/* The origin is the hinge, and the petal reaches the centre when closed. */}
            <g transform={`rotate(${angle}) translate(0 ${-HINGE})`}>
              <path
                className={`petal ${state}`}
                style={{ transform: `scaleY(${SCALES[state]})` }}
                d={`M${-halfWidth + 1} 0H${halfWidth - 1}L0 ${HINGE - 3}Z`}
              />
            </g>
            <text
              className='number'
              x={radius * Math.sin(radians)}
              y={-radius * Math.cos(radians)}
            >
              {petal}
            </text>
          </g>
        );
      })}

      {CORNERS.map(({ x, y }, corner) => (
        <g key={`${x} ${y}`}>
          {lamps.map((lamp, index) => {
            const cx = x * 191;
            const cy = y * (165 - index * LAMP_GAP * 0.72);
            return (
              <g key={lamp.id}>
                <title>
                  {lamp.isMeasured
                    ? `${lamp.name} ${corner + 1}`
                    : `${lamp.name} (commanded)`}
                </title>
                <circle
                  className={`lamp tone-${lamp.tones[corner]}`}
                  cx={cx}
                  cy={cy}
                  r={6.5}
                />
                <text
                  className='lamp-label'
                  x={cx - x * 12}
                  y={cy}
                  textAnchor={x < 0 ? 'start' : 'end'}
                >
                  {lamp.label}
                </text>
              </g>
            );
          })}
        </g>
      ))}
    </Box>
  );
}
