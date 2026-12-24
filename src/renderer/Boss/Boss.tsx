/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Boss.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Button, Typography } from '@mui/material';
import { ChevronDown, ChevronRight } from 'lucide-react';
import React from 'react';
import { BosonHeader } from 'renderer/components';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import ExposureState from './ExposureState';
import {
  getHartmannState,
  getMotorPosition,
  getMotorStatus,
  getShutterState,
  type State,
} from './status';

const ACTUATORS = ['A', 'B', 'C'];

const COLORS = {
  normal: 'text.primary',
  warning: 'warning.main',
  error: 'error.main',
} as const;

function Row(props: { label: string; children: React.ReactNode }) {
  return (
    <>
      <Typography variant='overline' color='text.secondary' noWrap>
        {props.label}
      </Typography>
      <Box sx={{ minWidth: 0 }}>{props.children}</Box>
    </>
  );
}

function Value({ state, current }: { state: State; current: boolean }) {
  return (
    <Typography
      variant='body2'
      sx={{
        fontFamily: 'fontFamilyMono',
        color: current ? COLORS[state.severity] : 'text.disabled',
      }}
    >
      {state.label}
    </Typography>
  );
}

const GRID = {
  display: 'grid',
  gridTemplateColumns: '108px minmax(0, 1fr)',
  columnGap: 1,
  rowGap: 1,
  alignItems: 'center',
} as const;

export default function Boss() {
  const keywords = useKeywords([
    'boss.shutterStatus',
    'boss.screenStatus',
    'boss.motorPosition',
    'boss.motorStatus',
  ]);
  const isCurrent = useIsCurrent();
  const [showCollimator, setShowCollimator] = React.useState(true);

  const shutter = keywords['boss.shutterStatus'];
  const screen = keywords['boss.screenStatus'];
  const positions = keywords['boss.motorPosition'];
  const statuses = keywords['boss.motorStatus'];
  const Icon = showCollimator ? ChevronDown : ChevronRight;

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
          BOSS
        </Typography>
      </BosonHeader>

      <Box sx={{ flexGrow: 1, minHeight: 0, overflow: 'auto', px: 2, py: 1.5 }}>
        <Box sx={GRID}>
          <Row label='Exp status'>
            <ExposureState />
          </Row>
        </Box>

        <Box sx={{ borderTop: 1, borderColor: 'divider', mt: 1.5, pt: 1.5 }}>
          <Typography variant='h6' component='h2' sx={{ mb: 1 }}>
            Spectrograph 1
          </Typography>
          <Box sx={GRID}>
            <Row label='Shutter'>
              <Value
                state={getShutterState(shutter?.values[0])}
                current={isCurrent(shutter)}
              />
            </Row>
            <Row label='Hartmann'>
              <Value
                state={getHartmannState(screen?.values[0])}
                current={isCurrent(screen)}
              />
            </Row>
          </Box>
        </Box>

        <Box sx={{ borderTop: 1, borderColor: 'divider', mt: 1.5, pt: 1 }}>
          <Button
            variant='text'
            size='small'
            aria-expanded={showCollimator}
            startIcon={<Icon size={14} />}
            onClick={() => setShowCollimator(!showCollimator)}
            sx={{ ml: -1, mb: 0.5 }}
          >
            Collimator
          </Button>
          {showCollimator && (
            <Box sx={GRID}>
              {ACTUATORS.map((name, index) => (
                <Row key={name} label={`Actuator ${name}`}>
                  <Box sx={{ display: 'flex', gap: 2 }}>
                    <Box sx={{ minWidth: 110 }}>
                      <Value
                        state={{
                          label: `${getMotorPosition(positions?.values[index])} steps`,
                          severity: 'normal',
                        }}
                        current={isCurrent(positions)}
                      />
                    </Box>
                    <Value
                      state={getMotorStatus(statuses?.values[index])}
                      current={isCurrent(statuses)}
                    />
                  </Box>
                </Row>
              ))}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
