/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Boss.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import React from 'react';
import {
  BosonHeader,
  Field,
  getValueColor,
  ObservatoryWindow,
  Panel,
  Value,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import EnvironmentPanel from './EnvironmentPanel';
import ExposureState from './ExposureState';
import {
  getHartmannState,
  getMotorPosition,
  getMotorStatus,
  getShutterState,
} from './status';

const ACTUATORS = ['A', 'B', 'C'];

function Spectrograph() {
  const keywords = useKeywords(['boss.shutterStatus', 'boss.screenStatus']);
  const isCurrent = useIsCurrent();

  const shutter = keywords['boss.shutterStatus'];
  const screen = keywords['boss.screenStatus'];
  const shutterState = getShutterState(shutter?.values[0]);
  const hartmannState = getHartmannState(screen?.values[0]);

  return (
    <Panel title='Spectrograph 1'>
      <Field label='Shutter'>
        <Value current={isCurrent(shutter)} severity={shutterState.severity}>
          {shutterState.label}
        </Value>
      </Field>
      <Field label='Hartmann'>
        <Value current={isCurrent(screen)} severity={hartmannState.severity}>
          {hartmannState.label}
        </Value>
      </Field>
    </Panel>
  );
}

function Collimator() {
  const keywords = useKeywords(['boss.motorPosition', 'boss.motorStatus']);
  const isCurrent = useIsCurrent();
  const [expanded, setExpanded] = React.useState(true);

  const positions = keywords['boss.motorPosition'];
  const statuses = keywords['boss.motorStatus'];

  return (
    <Panel
      title='Collimator'
      flush
      expanded={expanded}
      onToggle={() => setExpanded(!expanded)}
    >
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Actuator</TableCell>
            <TableCell align='right'>Position (steps)</TableCell>
            <TableCell align='right'>Status</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {ACTUATORS.map((name, index) => {
            const status = getMotorStatus(statuses?.values[index]);
            return (
              <TableRow key={name}>
                <TableCell sx={{ color: 'text.secondary' }}>{name}</TableCell>
                <TableCell
                  align='right'
                  sx={{ color: getValueColor(isCurrent(positions)) }}
                >
                  {getMotorPosition(positions?.values[index])}
                </TableCell>
                <TableCell
                  align='right'
                  sx={{
                    color: getValueColor(isCurrent(statuses), status.severity),
                  }}
                >
                  {status.label}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Panel>
  );
}

function BossView() {
  return (
    <>
      <BosonHeader>
        <WindowTitle>BOSS</WindowTitle>
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Stack spacing={1.5}>
          <ExposureState />
          <Spectrograph />
          <EnvironmentPanel />
          <Collimator />
        </Stack>
      </WindowContent>
    </>
  );
}

/** At LCO the spectrograph is controlled by `yao`, which has other keywords. */
export default function Boss() {
  return (
    <ObservatoryWindow title='BOSS' observatory='APO'>
      <BossView />
    </ObservatoryWindow>
  );
}
