/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Slew.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import { BosonHeader, WindowContent, WindowTitle } from 'renderer/components';
import { useObservatory, useTccKeywords } from 'renderer/hooks';
import { getCoordinateLabels } from 'renderer/tcc';
import OffsetPanel from './OffsetPanel';
import SlewPanel from './SlewPanel';
import TelescopeBar, { TELESCOPE_KEYWORDS } from './TelescopeBar';

/** Moves the telescope to a target, or from the current one. */
export default function Slew() {
  const observatory = useObservatory();
  const keywords = useTccKeywords(TELESCOPE_KEYWORDS);

  return (
    <Box
      component='main'
      sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <BosonHeader>
        <WindowTitle>Slews and offsets</WindowTitle>
      </BosonHeader>
      <TelescopeBar keywords={keywords} observatory={observatory} />
      <WindowContent sx={{ p: 2 }}>
        <Box
          // The options of each telescope are different.
          key={observatory}
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)',
            gap: 1.5,
            alignItems: 'start',
          }}
        >
          <SlewPanel />
          <OffsetPanel labels={getCoordinateLabels(keywords)} />
        </Box>
      </WindowContent>
    </Box>
  );
}
