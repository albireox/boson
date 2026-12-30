/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-27
 *  @Filename: Ephemeris.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import React from 'react';
import {
  BosonHeader,
  HeaderIconButton,
  Panel,
  Value,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { useClock, useObservatory } from 'renderer/hooks';
import { julianDay, lmst, toShortHms, toSjd, toTai, toUtc } from 'renderer/tcc';
import { getAltitude, getMoonPhase } from './bodies';
import {
  DAY,
  formatDuration,
  formatLocal,
  formatTimeLeft,
  formatUtc,
  getLocal,
  getNight,
  getNightLength,
  getNoon,
  type ObservatorySite,
  SITES,
} from './night';
import NightPlot from './NightPlot';

const TITLE = 'Ephemeris';

const formatPercentage = (fraction: number) =>
  `${(fraction * 100).toFixed(0)} %`;

interface ContentsProps {
  observatory: string;
  site: ObservatorySite;
}

function Contents({ observatory, site }: ContentsProps) {
  const { now, warning } = useClock();
  const noon = getNoon(now, site.longitude);
  // When the selected night starts, or `null` to follow the current one.
  const [selected, setSelected] = React.useState<number | null>(null);
  const start = selected ?? noon;
  const isCurrentNight = start === noon;
  const night = React.useMemo(() => getNight(start, site), [start, site]);
  const selectNight = (value: number) =>
    setSelected(value === noon ? null : value);

  const local = getLocal(now, site.timeZone);
  const phase = getMoonPhase(now);
  const nightLength = getNightLength(night);
  const lengths: [string, number | undefined][] = [
    ['Night', nightLength?.total],
    ['Dark', nightLength?.dark],
    ['Bright', nightLength?.bright],
  ];
  const next = isCurrentNight
    ? night.events.find(({ time }) => time && time > now)
    : undefined;
  // It changes little during a night.
  const nightPhase = getMoonPhase(start + DAY / 2);
  const formatAltitude = (value: number) => `${value.toFixed(1)}°`;

  const columns: [string, string][][] = [
    [
      ['UTC', toUtc(now)],
      ['TAI', toTai(now)],
      [`Local (${local.zone})`, `${local.date} ${local.time}`],
      ['LMST', toShortHms(lmst(now, site.longitude))],
    ],
    [
      ['MJD', (julianDay(now) - 2400000.5).toFixed(5)],
      ['JD', julianDay(now).toFixed(5)],
      ['SJD', toSjd(now, observatory).toString()],
    ],
    [
      ['Sun altitude', formatAltitude(getAltitude('sun', now, site))],
      ['Moon altitude', formatAltitude(getAltitude('moon', now, site))],
      ['Moon phase', phase.name],
      ['Illumination', formatPercentage(phase.illumination)],
    ],
  ];

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>{TITLE}</WindowTitle>
        <Typography variant='caption' color='textSecondary' sx={{ pr: 1 }}>
          {observatory}
        </Typography>
        <HeaderIconButton
          Icon={ChevronLeft}
          label='Previous night'
          onClick={() => selectNight(start - DAY)}
        />
        <Button
          size='small'
          disabled={isCurrentNight}
          onClick={() => setSelected(null)}
        >
          Current night
        </Button>
        <HeaderIconButton
          Icon={ChevronRight}
          label='Next night'
          onClick={() => selectNight(start + DAY)}
        />
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
            gap: 1.5,
            '& > :first-of-type': { gridColumn: '1 / -1' },
          }}
        >
          <Panel
            title='Now'
            note={
              warning && (
                <Box component='span' sx={{ color: 'warning.main' }}>
                  {warning}
                </Box>
              )
            }
          >
            {/* The values are next to their labels, and the space between the
                columns, so that it is clear which one belongs to each label. */}
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                columnGap: 3,
              }}
            >
              {columns.map((fields) => (
                <Box
                  key={fields[0][0]}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'auto auto',
                    gridAutoRows: 24,
                    alignContent: 'start',
                    alignItems: 'center',
                    columnGap: 2,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {fields.map(([label, value]) => (
                    <React.Fragment key={label}>
                      <Typography variant='body2' color='textSecondary'>
                        {label}
                      </Typography>
                      <Value>{value}</Value>
                    </React.Fragment>
                  ))}
                </Box>
              ))}
            </Box>
          </Panel>

          <Panel
            title={`Night of ${getLocal(start, site.timeZone).date}`}
            note={`Moon ${formatPercentage(nightPhase.illumination)}`}
            flush
          >
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                columnGap: 2,
                px: 2,
                pb: 0.5,
              }}
            >
              {lengths.map(([label, length]) => (
                <Box
                  key={label}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                >
                  <Typography variant='body2' color='textSecondary'>
                    {label}
                  </Typography>
                  <Value>
                    {length === undefined ? '-' : formatDuration(length)}
                  </Value>
                </Box>
              ))}
            </Box>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Event</TableCell>
                  <TableCell align='right'>UTC</TableCell>
                  <TableCell align='right'>Local</TableCell>
                  <TableCell align='right'>From now</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {night.events.map((event) => {
                  const { label, time } = event;
                  const isPast = time !== undefined && time <= now;
                  const color = isPast ? 'text.secondary' : 'text.primary';
                  const values =
                    time === undefined
                      ? ['-', '-', '-']
                      : [
                          formatUtc(time),
                          formatLocal(time, site.timeZone),
                          formatTimeLeft(time - now),
                        ];
                  return (
                    <TableRow key={label} selected={event === next}>
                      <TableCell
                        sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}
                      >
                        {label}
                      </TableCell>
                      {values.map((value, index) => (
                        <TableCell
                          key={index}
                          align='right'
                          sx={{ color, whiteSpace: 'nowrap' }}
                        >
                          {value}
                        </TableCell>
                      ))}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Panel>

          {/* It only changes once per minute. */}
          <NightPlot night={night} time={Math.floor(now / 60) * 60} />
        </Box>
      </WindowContent>
    </>
  );
}

/** The time, and when the Sun and the Moon rise and set at the observatory. */
export default function Ephemeris() {
  const observatory = useObservatory();
  const site = SITES[observatory];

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
      {site ? (
        // The selected night is not the same at the other observatory.
        <Contents key={observatory} observatory={observatory} site={site} />
      ) : (
        <>
          <BosonHeader>
            <WindowTitle>{TITLE}</WindowTitle>
          </BosonHeader>
          <Typography color='textSecondary' sx={{ p: 3, textAlign: 'center' }}>
            The observatory is not known
          </Typography>
        </>
      )}
    </Box>
  );
}
