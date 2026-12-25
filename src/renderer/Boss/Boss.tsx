/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: Boss.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack } from '@mui/material';
import { BosonHeader, WindowContent, WindowTitle } from 'renderer/components';
import { useObservatory } from 'renderer/hooks';
import ApoBoss from './ApoBoss';
import LcoBoss, { UpdateButton } from './LcoBoss';

/** The BOSS spectrograph of each observatory, which are controlled by different actors. */
export default function Boss() {
  const isLco = useObservatory() === 'LCO';

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>BOSS</WindowTitle>
        {isLco && <UpdateButton />}
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack spacing={1.5}>{isLco ? <LcoBoss /> : <ApoBoss />}</Stack>
      </WindowContent>
    </Box>
  );
}
