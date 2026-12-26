/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: TargetDetails.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import { ToneSwatch } from 'renderer/components';
import { useAngleFormat } from 'renderer/hooks';
import { formatCoordinate } from 'renderer/tcc';
import { type Fibre, FIBRE_STATES } from './fibres';
import { formatFixed, formatPositioner } from './format';

/** All that is known about a fibre and its target. */
export default function TargetDetails({ fibre }: { fibre: Fibre }) {
  const format = useAngleFormat();
  const { label, tone } = FIBRE_STATES[fibre.state];
  const hasOffset = Boolean(fibre.deltaRa) || Boolean(fibre.deltaDec);
  const coordinate = (value: number | undefined, axis: string) =>
    value === undefined
      ? undefined
      : formatCoordinate(value, axis, format).text;

  const rows: [label: string, value: string | undefined][] = [
    ['Category', fibre.category],
    ['Carton', fibre.carton],
    ['Program', fibre.program],
    ['Cadence', fibre.cadence],
    ['Catalogue ID', fibre.catalogId],
    ['RA', coordinate(fibre.ra, 'RA')],
    ['Dec', coordinate(fibre.dec, 'Dec')],
    [
      'Offset',
      hasOffset
        ? `${formatFixed(fibre.deltaRa, 2)}, ${formatFixed(fibre.deltaDec, 2)} ″`
        : undefined,
    ],
    ['r', fibre.rMag?.toFixed(2)],
    ['Gaia G', fibre.gMag?.toFixed(2)],
    ['H', fibre.hMag?.toFixed(2)],
    ['Fibre', fibre.fibre?.toString()],
    ['Hole', fibre.hole],
    ['Decollided', fibre.isDecollided ? 'Yes' : undefined],
    ['ToO', fibre.isToo ? 'Yes' : undefined],
  ];

  return (
    <Stack spacing={0.5}>
      <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant='h5' component='h3'>
          {formatPositioner(fibre.positioner)}
        </Typography>
        <ToneSwatch tone={tone} />
        <Typography variant='body2'>{label}</Typography>
      </Stack>
      <Box
        component='dl'
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns: 'max-content 1fr',
          columnGap: 1.5,
          alignItems: 'baseline',
        }}
      >
        {rows
          .filter(([, value]) => value)
          .map(([name, value]) => (
            <Box key={name} sx={{ display: 'contents' }}>
              <Typography component='dt' variant='body2' color='textSecondary'>
                {name}
              </Typography>
              <Typography
                component='dd'
                variant='caption'
                sx={{ m: 0, overflowWrap: 'anywhere' }}
              >
                {value}
              </Typography>
            </Box>
          ))}
      </Box>
    </Stack>
  );
}
