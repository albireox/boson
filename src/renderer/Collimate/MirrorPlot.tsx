/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: MirrorPlot.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography, useTheme } from '@mui/material';
import { ChartsContainer } from '@mui/x-charts/ChartsContainer';
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine';
import { useXScale, useYScale } from '@mui/x-charts/hooks';
import { getCameraPositions } from './values';

const SIZE = 250;

/** The cameras, a square for GFA2 and a triangle for GFA5, and a line to GFA2. */
function Cameras({ rotPos }: { rotPos: number }) {
  const theme = useTheme();
  const xScale = useXScale<'linear'>();
  const yScale = useYScale<'linear'>();
  const { gfa2, gfa5 } = getCameraPositions(rotPos);

  const x2 = xScale(gfa2.x);
  const y2 = yScale(gfa2.y);
  const x5 = xScale(gfa5.x);
  const y5 = yScale(gfa5.y);
  const marker = {
    fill: theme.palette.background.paper,
    stroke: theme.palette.text.primary,
    strokeWidth: 2,
  };

  return (
    <g>
      <line
        x1={xScale(0)}
        y1={yScale(0)}
        x2={x2}
        y2={y2}
        stroke={theme.palette.text.secondary}
        strokeWidth={2}
      />
      <circle
        cx={xScale(0)}
        cy={yScale(0)}
        r={4}
        fill={theme.palette.text.primary}
      />
      <rect x={x2 - 9} y={y2 - 9} width={18} height={18} {...marker}>
        <title>GFA2</title>
      </rect>
      <path d={`M ${x5} ${y5 - 11} l 11 19 h -22 Z`} {...marker}>
        <title>GFA5</title>
      </path>
    </g>
  );
}

interface MirrorPlotProps {
  /** The angle of the rotator, or `undefined` if it is not known or current. */
  rotPos: number | undefined;
}

export default function MirrorPlot({ rotPos }: MirrorPlotProps) {
  const angle =
    rotPos === undefined ? '?' : getCameraPositions(rotPos).angle.toString();
  const axis = { min: -1, max: 1, position: 'none' as const };

  return (
    <Box sx={{ width: SIZE, maxWidth: '100%', textAlign: 'center' }}>
      <Typography variant='body2'>
        GFA2 ang: {angle === '?' ? angle : `${angle}°`}
      </Typography>
      <Typography variant='caption' color='textSecondary' component='p'>
        View from focal plane to sky
      </Typography>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, my: 0.5 }}>
        <ChartsContainer
          width={SIZE - 2}
          height={SIZE - 2}
          series={[]}
          xAxis={[axis]}
          yAxis={[axis]}
          margin={8}
        >
          <ChartsReferenceLine x={0} />
          <ChartsReferenceLine y={0} />
          {rotPos !== undefined && <Cameras rotPos={rotPos} />}
        </ChartsContainer>
      </Box>
      <Typography variant='caption' color='textSecondary' component='p'>
        +x mirror → · +y mirror ↑ · ■ GFA2 · ▲ GFA5
      </Typography>
    </Box>
  );
}
