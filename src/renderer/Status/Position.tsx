/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Position.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, LinearProgress, Typography } from '@mui/material';
import React from 'react';
import type { Keyword } from 'renderer/api';
import { useNow, useObservatory } from 'renderer/hooks';
import { LONGITUDES, lmst, toShortHms, toSjd, toTai } from './convert';
import {
  getNetPosition,
  getPointing,
  getSlew,
  getSlewProgress,
} from './values';
import { Field, Section } from './Section';

interface Props {
  keywords: Record<string, Keyword | undefined>;
}

export function NetPosition({ keywords }: Props) {
  const position = getNetPosition(keywords);

  return (
    <Section title='Net position'>
      <Field label='Name' value={position.name} />
      <Field
        label={position.labels[0]}
        value={position.pos1}
        unit={position.pos1Unit}
      />
      <Field label={position.labels[1]} value={position.pos2} unit={`°'"`} />
      <Field label='Coord. system' value={position.system} />
      <Field
        label='Rot'
        value={position.rotator}
        unit={`° ${position.rotatorType}`}
      />
    </Section>
  );
}

export function Pointing({ keywords }: Props) {
  const observatory = useObservatory();
  const seconds = useNow(1000) / 1000;
  const pointing = getPointing(keywords, observatory);
  const longitude = observatory === 'LCO' ? LONGITUDES.LCO : LONGITUDES.APO;

  return (
    <Section title='Pointing and time' columns={2}>
      <Field label='HA' value={pointing.hourAngle} unit='hms' />
      <Field
        label='LMST'
        value={toShortHms(lmst(seconds, longitude))}
        unit='hms'
      />
      <Field label='Airmass' value={pointing.airmass} />
      <Field label='TAI' value={toTai(seconds)} />
      <Field label='ZD' value={pointing.zenithDistance} unit='°' />
      <Field label='SJD' value={toSjd(seconds)} unit='days' />
      <Field label='Focus' value={pointing.focus} unit='μm' />
      <Field label='Scale' value={pointing.scale} unit='1e6' />
    </Section>
  );
}

function SlewBar({ duration }: { duration: number }) {
  // Mounted when the slew starts.
  const [start] = React.useState(() => Date.now());
  const now = useNow(100);
  const { percent, remaining } = getSlewProgress(
    (now - start) / 1000,
    duration
  );

  return (
    <>
      <Typography variant='caption' component='p'>
        Slew progress: {remaining}s remaining
      </Typography>
      <LinearProgress variant='determinate' value={percent} />
    </>
  );
}

export function Slew({ keywords }: Props) {
  const { visible, duration } = getSlew(keywords);
  if (!visible) return null;

  return (
    <Box sx={{ px: 2, pt: 1 }}>
      <SlewBar duration={duration} />
    </Box>
  );
}
