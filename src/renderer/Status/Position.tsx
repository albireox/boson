/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Position.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import type { Keyword } from 'renderer/api';
import { Field, Panel, Value } from 'renderer/components';
import { useAngleFormat, useClock, useObservatory } from 'renderer/hooks';
import {
  getNetPosition,
  getPointing,
  LONGITUDES,
  lmst,
  toShortHms,
  toSjd,
  toTai,
  toUtc,
  hasValue,
  type StatusKeyword,
} from 'renderer/tcc';

interface Props {
  keywords: Record<string, Keyword | undefined>;
  /** Whether the values of all of these keywords are reliable. */
  isCurrent: (...names: StatusKeyword[]) => boolean;
  /** Whether to show the values that only the TCC at APO has. */
  isApo: boolean;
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
        {unit && hasValue(value) && (
          <Box component='span' sx={{ color: 'text.secondary' }}>
            {` ${unit}`}
          </Box>
        )}
      </Value>
    </Field>
  );
}

export function NetPosition({ keywords, isCurrent, isApo }: Props) {
  const position = getNetPosition(keywords, useAngleFormat());
  const isPositionCurrent = isCurrent('tcc.ObjNetPos');

  return (
    <Panel title='Net position'>
      {isApo && (
        <Item
          label='Name'
          value={position.name}
          current={isCurrent('tcc.ObjName')}
        />
      )}
      <Item
        label={position.labels[0]}
        value={position.pos1.value}
        unit={position.pos1.unit}
        current={isPositionCurrent}
      />
      <Item
        label={position.labels[1]}
        value={position.pos2.value}
        unit={position.pos2.unit}
        current={isPositionCurrent}
      />
      <Item
        label='Coord. system'
        value={position.system}
        current={isCurrent('tcc.ObjSys')}
      />
      {isApo && (
        <Item
          label='Rot'
          value={position.rotator}
          unit={`° ${position.rotatorType}`.trim()}
          current={isCurrent('tcc.RotPos', 'tcc.RotType')}
        />
      )}
    </Panel>
  );
}

export function Pointing({ keywords, isCurrent, isApo }: Props) {
  const observatory = useObservatory();
  const { now: seconds, warning } = useClock();
  const pointing = getPointing(keywords, observatory);
  const longitude = observatory === 'LCO' ? LONGITUDES.LCO : LONGITUDES.APO;

  // From the telescope and from the clock.
  const isAxisCurrent = isCurrent('tcc.AxePos');
  const telescope: ItemProps[] = [
    {
      label: 'HA',
      value: pointing.hourAngle,
      unit: 'hms',
      current:
        observatory === 'LCO' ? isCurrent('lcotcc.tccHA') : isAxisCurrent,
    },
    { label: 'Airmass', value: pointing.airmass, current: isAxisCurrent },
    {
      label: 'ZD',
      value: pointing.zenithDistance,
      unit: '°',
      current: isAxisCurrent,
    },
    {
      label: 'Focus',
      value: pointing.focus,
      unit: 'μm',
      current: isCurrent('tcc.SecFocus'),
    },
  ];
  if (isApo) {
    telescope.push({
      label: 'Scale',
      value: pointing.scale,
      unit: '×1e6',
      current: isCurrent('tcc.ScaleFac'),
    });
  }
  const clock: ItemProps[] = [
    { label: 'LMST', value: toShortHms(lmst(seconds, longitude)), unit: 'hms' },
    { label: 'UTC', value: toUtc(seconds) },
    { label: 'TAI', value: toTai(seconds) },
    { label: 'SJD', value: toSjd(seconds, observatory).toString() },
  ];

  return (
    <Panel title='Pointing and time' note={warning}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 3fr)',
          columnGap: 4,
        }}
      >
        <div>
          {telescope.map((item) => (
            <Item key={item.label} {...item} />
          ))}
        </div>
        <div>
          {clock.map((item) => (
            <Item key={item.label} {...item} />
          ))}
          {isApo && (
            <Item
              label='Instrument'
              value={pointing.instrument}
              current={isCurrent('tcc.Inst')}
            />
          )}
        </div>
      </Box>
    </Panel>
  );
}
