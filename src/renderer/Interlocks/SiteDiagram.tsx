/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: SiteDiagram.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import type { CSSObject, Theme } from '@mui/material/styles';
import { getToneColor } from 'renderer/components/ToneSwatch';
import type { Tone } from 'renderer/components/tones';
import type { Interlocks } from 'renderer/plc';
import { getStopButtonStatus, STOP_BUTTONS } from './hardware';

const RADIUS = 11;
const TONES: Tone[] = ['success', 'warning', 'error', 'unknown'];

function getStyles(theme: Theme): CSSObject {
  return {
    display: 'block',
    width: '100%',
    maxWidth: 304,
    mx: 'auto',
    userSelect: 'none',
    '& .area': {
      fill: theme.palette.background.default,
      stroke: theme.palette.divider,
    },
    '& .telescope': {
      fill: 'none',
      stroke: theme.palette.text.disabled,
      strokeWidth: 1.5,
    },
    '& .area-name': {
      fill: theme.palette.text.secondary,
      fontFamily: theme.typography.fontFamily,
      fontSize: 11,
    },
    '& .button': { cursor: 'pointer', outline: 'none' },
    '& .button circle': {
      fill: theme.palette.background.paper,
      strokeWidth: 1.75,
    },
    '& .button text': {
      fill: theme.palette.text.primary,
      fontFamily: theme.typography.fontFamilyMono,
      fontSize: 9.5,
      fontWeight: 600,
      textAnchor: 'middle',
      dominantBaseline: 'central',
    },
    '& .button:hover circle, & .button:focus-visible circle': {
      strokeWidth: 3.5,
    },
    '@keyframes stop-button': { '50%': { opacity: 0.25 } },
    '& .button .halo': {
      fill: 'none',
      stroke: theme.palette.error.main,
      strokeWidth: 2,
      animation: 'stop-button 1.4s steps(6) infinite',
      '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
    },
    ...Object.fromEntries(
      TONES.map((tone) => [
        `& .tone-${tone} circle`,
        {
          stroke: getToneColor(theme, tone),
          strokeDasharray: tone === 'unknown' ? '3 2.5' : undefined,
        },
      ])
    ),
    '& .tone-error .body': { fill: theme.palette.error.main },
    '& .tone-error text': { fill: theme.palette.background.paper },
  };
}

interface SiteDiagramProps {
  interlocks: Interlocks;
  onOpen: (name: string) => void;
}

/** The stop buttons, as seen from above. It is not to scale. */
export default function SiteDiagram({ interlocks, onOpen }: SiteDiagramProps) {
  return (
    <Box
      component='svg'
      role='group'
      aria-label='Stop buttons'
      viewBox='8 8 324 284'
      sx={getStyles}
    >
      <rect className='area' x={24} y={24} width={292} height={252} rx={14} />
      <rect className='area' x={80} y={60} width={180} height={180} rx={90} />
      <rect className='area' x={118} y={98} width={104} height={104} rx={8} />
      {/* The telescope and its fork. */}
      <circle className='telescope' cx={170} cy={164} r={18} />
      <circle className='telescope' cx={170} cy={164} r={5} />
      <path className='telescope' d='M148 134V182M192 134V182' />
      <text className='area-name' x={36} y={43}>
        Lower level
      </text>
      <text className='area-name' x={246} y={92}>
        Rail
      </text>
      <text className='area-name' x={226} y={196}>
        Wind
      </text>
      {STOP_BUTTONS.map((button) => {
        const { text, tone } = getStopButtonStatus(interlocks, button);
        const open = () => onOpen(button.name);
        return (
          <g
            key={button.name}
            role='button'
            tabIndex={0}
            aria-label={`${button.label}: ${text}`}
            className={`button tone-${tone}`}
            onClick={open}
            onKeyDown={(event) => {
              if (event.key === 'Enter') open();
            }}
          >
            <title>{`${button.label}: ${text}`}</title>
            <circle className='body' cx={button.x} cy={button.y} r={RADIUS} />
            {tone === 'error' && (
              <circle
                className='halo'
                cx={button.x}
                cy={button.y}
                r={RADIUS + 5}
              />
            )}
            <text x={button.x} y={button.y}>
              {button.shortLabel}
            </text>
          </g>
        );
      })}
    </Box>
  );
}
