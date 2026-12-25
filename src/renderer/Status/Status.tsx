/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Status.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack } from '@mui/material';
import { BosonHeader, WindowContent, WindowTitle } from 'renderer/components';
import {
  useConnectionStatus,
  useObservatory,
  useTccKeywords,
} from 'renderer/hooks';
import { STATUS_KEYWORDS } from 'renderer/tcc';
import { NetPosition, Pointing } from './Position';
import { Axes, Offsets } from './Tables';

export default function Status() {
  const keywords = useTccKeywords(STATUS_KEYWORDS);
  const props = {
    keywords,
    // The TCC at LCO does not send all the keywords (see `TCCStatus` in lcoTCC).
    isApo: useObservatory() !== 'LCO',
    current: useConnectionStatus()?.state === 'connected',
  };

  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <BosonHeader>
        <WindowTitle>Telescope status</WindowTitle>
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack spacing={1.5}>
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr)',
                md: 'minmax(0, 2fr) minmax(0, 3fr)',
              },
            }}
          >
            <NetPosition {...props} />
            <Pointing {...props} />
          </Box>
          {props.isApo && <Offsets {...props} />}
          <Axes {...props} />
        </Stack>
      </WindowContent>
    </Box>
  );
}
