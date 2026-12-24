/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Apogee.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Typography } from '@mui/material';
import React from 'react';
import { BosonHeader } from 'renderer/Components';
import CalBox from './Components/CalBox';
import Collimator from './Components/Collimator';
import Exposure from './Components/Exposure';
import ExposureStatus from './Components/ExposureStatus';
import FPIShutter from './Components/FPIShutter';
import Shutter from './Components/Shutter';
import Telemetry from './Components/Telemetry';

export default function Apogee() {
  // The outcome of the last command.
  const [message, setMessage] = React.useState('');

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
        <Typography variant='h3' component='h1' noWrap>
          APOGEE
        </Typography>
      </BosonHeader>
      <Exposure message={message} onMessage={setMessage}>
        <ExposureStatus />
        <Telemetry />
        <Shutter onMessage={setMessage} />
        <CalBox onMessage={setMessage} />
        <Collimator onMessage={setMessage} />
        <FPIShutter onMessage={setMessage} />
      </Exposure>
    </Box>
  );
}
