/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ObservatoryWindow.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography } from '@mui/material';
import { useObservatory } from 'renderer/hooks';
import BosonHeader from './BosonHeader';
import WindowTitle from './WindowTitle';

interface ObservatoryWindowProps {
  title: string;
  /** The only observatory in which the window is useful. */
  observatory: string;
  children: React.ReactNode;
}

/** The contents of a window that is only for one observatory. In the other it says so. */
export default function ObservatoryWindow(props: ObservatoryWindowProps) {
  const { title, observatory, children } = props;
  const current = useObservatory();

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
      {current === observatory ? (
        children
      ) : (
        <>
          <BosonHeader>
            <WindowTitle>{title}</WindowTitle>
          </BosonHeader>
          <Typography color='textSecondary' sx={{ p: 3, textAlign: 'center' }}>
            This window is only available at {observatory}
          </Typography>
        </>
      )}
    </Box>
  );
}
