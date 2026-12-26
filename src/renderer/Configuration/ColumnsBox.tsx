/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: ColumnsBox.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import { ToneSwatch } from 'renderer/components';
import { type Fibre, FIBRE_STATES, formatColumns } from './fibres';
import { formatPositioner } from './format';

/** Everything in the file about a fibre, with the names that the columns have there. */
export default function ColumnsBox({ fibre }: { fibre: Fibre }) {
  const { label, tone } = FIBRE_STATES[fibre.state];
  return (
    <Stack spacing={0.75}>
      <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant='h5' component='h3'>
          {`${formatPositioner(fibre.positioner)} ${fibre.instrument}`}
        </Typography>
        <ToneSwatch tone={tone} />
        <Typography variant='body2'>{label}</Typography>
      </Stack>
      <Box component='dl' sx={{ m: 0, columnCount: 3, columnGap: 2.5 }}>
        {formatColumns(fibre).map(([name, value]) => (
          <Box
            key={name}
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: 1,
              breakInside: 'avoid',
            }}
          >
            <Typography component='dt' variant='body2' color='textSecondary'>
              {name}
            </Typography>
            <Typography
              component='dd'
              variant='caption'
              sx={{
                m: 0,
                minWidth: 0,
                textAlign: 'right',
                overflowWrap: 'anywhere',
              }}
            >
              {value}
            </Typography>
          </Box>
        ))}
      </Box>
    </Stack>
  );
}
