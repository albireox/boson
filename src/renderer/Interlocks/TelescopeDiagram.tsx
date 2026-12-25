/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: TelescopeDiagram.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import type { CSSObject, Theme } from '@mui/material/styles';
import { getToneColor, getToneStyle } from 'renderer/components/ToneSwatch';
import type { Tone } from 'renderer/components/tones';
import type { HardwareName, Status } from './hardware';

const TONES: Tone[] = ['success', 'warning', 'error', 'unknown'];

function getStyles(theme: Theme): CSSObject {
  return {
    display: 'block',
    width: '100%',
    userSelect: 'none',
    '& .structure': {
      fill: theme.palette.background.default,
      stroke: theme.palette.text.secondary,
      strokeWidth: 1.25,
      strokeLinejoin: 'round',
    },
    '& .detail': { stroke: theme.palette.text.disabled, fill: 'none' },
    '& .ground': { stroke: theme.palette.divider, strokeWidth: 1.5 },
    '& .moving': {
      transition: theme.transitions.create('transform', { duration: 600 }),
      '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
    },
    '& .building': { fill: 'none', strokeWidth: 1.5 },
    ...Object.fromEntries(
      TONES.map((tone) => {
        const { fill, ...line } = getToneStyle(theme, tone);
        return [
          `& .tone-${tone}`,
          {
            fill,
            ...line,
            strokeWidth: 1.5,
            '&.building': { fill: 'none', stroke: getToneColor(theme, tone) },
          },
        ];
      })
    ),
  };
}

interface TelescopeDiagramProps {
  hardware: Record<HardwareName, Status>;
  /** In degrees. The telescope is dashed if it is not known. */
  altitude: number | undefined;
}

/** The telescope as seen from one side, with the elements that can stop it. */
export default function TelescopeDiagram(props: TelescopeDiagramProps) {
  const { hardware, altitude } = props;
  const { building, stop15, lift } = hardware;
  const isBuildingClear = building.tone === 'success';
  const isStopExtended = stop15.text === 'Extended';

  return (
    <Box
      component='svg'
      role='img'
      aria-label='Side view of the telescope'
      viewBox='0 0 190 200'
      sx={getStyles}
    >
      <path className='ground' d='M0 186H190' />

      {/* When it is not clear it is around the telescope. */}
      <g
        className='moving'
        style={{ transform: `translateX(${isBuildingClear ? -118 : 0}px)` }}
      >
        <path
          className={`building tone-${building.tone}`}
          d='M22 186V34L95 12L168 34V186'
        />
      </g>

      <rect
        className={`moving tone-${lift.tone}`}
        x={76}
        y={178}
        width={38}
        height={5}
        rx={1.5}
        style={{
          transform: `translateY(${lift.text === 'Up' ? -22 : 0}px)`,
        }}
      />

      {/* The base, with the azimuth brake and the alignment clamp. */}
      <path className='structure' d='M66 186V168H124V186' />
      <path className='structure' d='M80 168L88 108H102L110 168Z' />
      <rect
        className={`tone-${hardware.azBrake.tone}`}
        x={56}
        y={170}
        width={8}
        height={14}
        rx={2}
      />
      <rect
        className={`tone-${hardware.clamp.tone}`}
        x={126}
        y={170}
        width={8}
        height={14}
        rx={2}
      />

      {/* It is under the telescope when it points to the horizon. */}
      <path
        className={`moving tone-${stop15.tone}`}
        d='M108 150H134L138 143H112Z'
        style={{
          transform: `translateX(${isStopExtended ? 0 : -12}px)`,
        }}
      />

      <g
        className='moving'
        opacity={altitude === undefined ? 0.45 : 1}
        style={{
          transformOrigin: '95px 108px',
          transform: `rotate(${90 - (altitude ?? 90)}deg)`,
        }}
      >
        <path
          className='structure'
          strokeDasharray={altitude === undefined ? '3 2.5' : undefined}
          d='M72 128H118L113 50H77Z'
        />
        <path
          className='detail'
          d='M73.5 104H116.5M75 80H115M77 50L95 60L113 50'
        />
        <rect
          className='structure'
          x={68}
          y={126}
          width={54}
          height={9}
          rx={2}
        />
        <rect
          className='structure'
          x={88}
          y={54}
          width={14}
          height={6}
          rx={1.5}
        />
      </g>
      <circle
        className={`tone-${hardware.altBrake.tone}`}
        cx={95}
        cy={108}
        r={7}
      />
    </Box>
  );
}
