/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Details.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import { formatTime } from './format';
import type { Fvc } from './fvc';
import type { Gfa } from './gfas';
import { getPowerTone, type Keywords } from './ieb';
import { type Animation, getExpectedAngles } from './motion';
import { getPositionerName, type Item } from './items';
import type { Layout } from './layout';
import { type Positioner, POSITIONER_STATES } from './positioners';
import ToneSwatch, { getTextColor } from 'renderer/components/ToneSwatch';
import type { Tone } from 'renderer/components/tones';
import { useNow } from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';

export interface FpsData {
  layout: Layout;
  positioners: ReadonlyMap<number, Positioner>;
  /** The current trajectory, if its paths are known. */
  animation: Animation | null;
  gfas: readonly Gfa[];
  fvc: Fvc;
  keywords: Keywords;
  /** Only those with a reliable value. */
  currentKeywords: Keywords;
}

type Row = [label: string, value: string | undefined, tone?: Tone];

interface CardProps {
  title: string;
  tone?: Tone;
  text?: string;
  rows: Row[];
}

function Card({ title, tone, text, rows }: CardProps) {
  return (
    <Stack spacing={0.5}>
      <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant='h5' component='h3'>
          {title}
        </Typography>
        {tone && <ToneSwatch tone={tone} />}
        {text && <Typography variant='body2'>{text}</Typography>}
      </Stack>
      <Box
        component='dl'
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns: 'max-content 1fr',
          columnGap: 1.5,
          alignItems: 'baseline',
        }}
      >
        {rows
          .filter(([, value]) => value)
          .map(([label, value, rowTone]) => (
            <Box key={label} sx={{ display: 'contents' }}>
              <Typography component='dt' variant='body2' color='textSecondary'>
                {label}
              </Typography>
              <Typography
                component='dd'
                variant='caption'
                sx={{ m: 0, color: getTextColor(rowTone) }}
              >
                {value}
              </Typography>
            </Box>
          ))}
      </Box>
    </Stack>
  );
}

function format(value: number | undefined, digits: number, unit: string) {
  return value === undefined ? undefined : `${value.toFixed(digits)}${unit}`;
}

function formatPower(power: boolean | undefined) {
  if (power === undefined) return undefined;
  return power ? 'On' : 'Off';
}

const POWER: Partial<Record<Tone, string>> = { success: 'On', off: 'Off' };

interface PositionerDetailsProps {
  id: number;
  data: FpsData;
}

function PositionerDetails({ id, data }: PositionerDetailsProps) {
  const { layout, positioners, animation } = data;
  const now = useNow(animation && animation.end === undefined ? 500 : null);
  const expected = getExpectedAngles(animation, id, now);

  const position = layout.positioners.find((item) => item.id === id);
  const positioner = positioners.get(id);
  const { label, tone } = POSITIONER_STATES[positioner?.state ?? 'unknown'];
  const { alpha, beta } = expected ?? positioner ?? {};
  // They have not been measured.
  const unit = expected ? '° (expected)' : '°';
  return (
    <Card
      title={getPositionerName(id)}
      tone={tone}
      text={label}
      rows={[
        ['Alpha', format(alpha, 2, unit)],
        ['Beta', format(beta, 2, unit)],
        ['Flags', positioner?.flags.join(', ')],
        ['Hole', position?.hole ?? 'Not in the diagram'],
        ['Sextant', position?.sextant.toString()],
        ['Fibres', position && (position.apogee ? 'APOGEE, BOSS' : 'BOSS')],
        ['CAN', positioner?.can],
        ['Firmware', positioner?.firmware],
        ['Updated', formatTime(positioner?.positionDate ?? positioner?.date)],
      ]}
    />
  );
}

/** All that is known about an element of the diagram. */
export default function Details({ item, data }: { item: Item; data: FpsData }) {
  const { layout, gfas, fvc, currentKeywords: keywords } = data;

  if (item.kind === 'positioner') {
    return <PositionerDetails id={item.id} data={data} />;
  }

  if (item.kind === 'gfa') {
    const gfa = gfas.find(({ id }) => id === item.id);
    if (!gfa) return null;
    return (
      <Card
        title={`GFA${gfa.id}`}
        tone={gfa.tone}
        text={gfa.text}
        rows={[
          ['CCD', format(gfa.ccdTemperature, 1, ' °C')],
          ['Base', format(gfa.baseTemperature, 1, ' °C'), gfa.baseTone],
          ['Cooler', format(gfa.coolerPower, 0, '%')],
          ['Camera power', formatPower(gfa.power)],
          ['NUC power', formatPower(gfa.computerPower)],
          ['Updated', formatTime(gfa.date)],
        ]}
      />
    );
  }

  if (item.kind === 'fvc') {
    const temperature = getNumber(keywords['jaeger.fvc_temperature']);
    return (
      <Card
        title='FVC'
        tone={fvc.tone}
        text={fvc.text}
        rows={[
          ['Exposure', format(fvc.exposureTime, 1, ' s')],
          ['CCD', format(fvc.ccdTemperature, 1, ' °C')],
          ['Base', format(fvc.baseTemperature, 1, ' °C')],
          ['Cooler', format(fvc.coolerPower, 0, '%')],
          ['IEB', format(temperature, 1, ' °C')],
          ['Camera power', formatPower(fvc.power)],
          ['NUC power', formatPower(fvc.computerPower)],
          ['NUC', fvc.computer.text, fvc.computer.tone],
          ['Updated', formatTime(fvc.date)],
        ]}
      />
    );
  }

  if (item.kind === 'sextant') {
    const voltage = getNumber(keywords['jaeger.voltage'], item.id - 1);
    const robots = getPowerTone(keywords['jaeger.power_sextant'], item.id);
    const can = getPowerTone(keywords['jaeger.power_can'], item.id);
    return (
      <Card
        title={`Sextant ${item.id}`}
        rows={[
          ['Robot power', POWER[robots] ?? 'Unknown'],
          ['CAN power', POWER[can] ?? 'Unknown'],
          ['Voltage', format(voltage, 1, ' V')],
        ]}
      />
    );
  }

  const fiducial = layout.fiducials.find(({ id }) => id === item.id);
  return (
    <Card title={`Fiducial ${item.id}`} rows={[['Hole', fiducial?.hole]]} />
  );
}
