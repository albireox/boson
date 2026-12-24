/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Status.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import { BosonHeader } from 'renderer/components';
import { useTccKeywords } from 'renderer/hooks';
import { NetPosition, Pointing, Slew } from './Position';
import { STATUS_KEYWORDS } from './values';
import { Axes, Offsets } from './Tables';

export default function Status() {
  const keywords = useTccKeywords(STATUS_KEYWORDS);

  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <BosonHeader>
        <Typography variant='h6' component='h1' noWrap>
          Telescope status
        </Typography>
      </BosonHeader>
      <Box sx={{ flexGrow: 1, minHeight: 0, overflow: 'auto', pb: 1 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Box sx={{ flex: 2, minWidth: 0 }}>
            <NetPosition keywords={keywords} />
          </Box>
          <Box sx={{ flex: 3, minWidth: 0 }}>
            <Pointing keywords={keywords} />
          </Box>
        </Stack>
        <Slew keywords={keywords} />
        <Stack spacing={1.5} sx={{ px: 1, pt: 1 }}>
          <Offsets keywords={keywords} />
          <Axes keywords={keywords} />
        </Stack>
      </Box>
    </Box>
  );
}
