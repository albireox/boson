/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Position.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import type { Keyword } from 'renderer/api';
import { Field, Panel, Value } from 'renderer/components';
import { useNow, useObservatory } from 'renderer/hooks';
import { LONGITUDES, lmst, toShortHms, toSjd, toTai, toUtc } from './convert';
import { getNetPosition, getPointing, NA } from './values';

interface Props {
  keywords: Record<string, Keyword | undefined>;
  /** Whether the values are reliable. */
  current: boolean;
}

interface ItemProps {
  label: string;
  value: string;
  unit?: string;
  current?: boolean;
}

function Item({ label, value, unit, current }: ItemProps) {
  return (
    <Field label={label}>
      <Value current={current}>
        {value}
        {unit && value !== NA && (
          <Box component='span' sx={{ color: 'text.secondary' }}>
            {` ${unit}`}
          </Box>
        )}
      </Value>
    </Field>
  );
}

export function NetPosition({ keywords, current }: Props) {
  const position = getNetPosition(keywords);

  return (
    <Panel title='Net position'>
      <Item label='Name' value={position.name} current={current} />
      <Item
        label={position.labels[0]}
        value={position.pos1}
        unit={position.pos1Unit}
        current={current}
      />
      <Item
        label={position.labels[1]}
        value={position.pos2}
        unit={`°'"`}
        current={current}
      />
      <Item label='Coord. system' value={position.system} current={current} />
      <Item
        label='Rot'
        value={position.rotator}
        unit={`° ${position.rotatorType}`.trim()}
        current={current}
      />
    </Panel>
  );
}

export function Pointing({ keywords, current }: Props) {
  const observatory = useObservatory();
  const seconds = useNow(1000) / 1000;
  const pointing = getPointing(keywords, observatory);
  const longitude = observatory === 'LCO' ? LONGITUDES.LCO : LONGITUDES.APO;

  // From the telescope and from the clock.
  const telescope: ItemProps[] = [
    { label: 'HA', value: pointing.hourAngle, unit: 'hms' },
    { label: 'Airmass', value: pointing.airmass },
    { label: 'ZD', value: pointing.zenithDistance, unit: '°' },
    { label: 'Focus', value: pointing.focus, unit: 'μm' },
    { label: 'Scale', value: pointing.scale, unit: '×1e6' },
  ];
  const clock: ItemProps[] = [
    { label: 'LMST', value: toShortHms(lmst(seconds, longitude)), unit: 'hms' },
    { label: 'UTC', value: toUtc(seconds) },
    { label: 'TAI', value: toTai(seconds) },
    { label: 'SJD', value: toSjd(seconds).toString() },
  ];

  return (
    <Panel title='Pointing and time'>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 3fr)',
          columnGap: 4,
        }}
      >
        <div>
          {telescope.map((item) => (
            <Item key={item.label} {...item} current={current} />
          ))}
        </div>
        <div>
          {clock.map((item) => (
            <Item key={item.label} {...item} />
          ))}
          <Item
            label='Instrument'
            value={pointing.instrument}
            current={current}
          />
        </div>
      </Box>
    </Panel>
  );
}
