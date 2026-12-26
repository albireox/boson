/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Apogee.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import React from 'react';
import { BosonHeader, Panel, WindowTitle } from 'renderer/components';
import CalBox from './components/CalBox';
import Collimator from './components/Collimator';
import Exposure from './components/Exposure';
import ExposureStatus from './components/ExposureStatus';
import FpiShutter from './components/FpiShutter';
import Shutter from './components/Shutter';
import Telemetry from './components/Telemetry';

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
        <WindowTitle>APOGEE</WindowTitle>
      </BosonHeader>
      <Exposure message={message} onMessage={setMessage}>
        <ExposureStatus />
        <Panel title='Instrument' flush>
          <Telemetry />
          <Shutter onMessage={setMessage} />
          <CalBox onMessage={setMessage} />
          <Collimator onMessage={setMessage} />
          <FpiShutter onMessage={setMessage} />
        </Panel>
      </Exposure>
    </Box>
  );
}
