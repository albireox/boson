/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: AltitudeCalculator.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Button, Stack, Tooltip, Typography } from '@mui/material';
import React from 'react';
import {
  BosonHeader,
  Field,
  Panel,
  SegmentedControl,
  Value,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { getAltitude, getMoonPhase } from 'renderer/Ephemeris/bodies';
import {
  getLocal,
  getNight,
  getNoon,
  type ObservatorySite,
  SITES,
} from 'renderer/Ephemeris/night';
import NightPlot, {
  MOON_DASH,
  type NightSeries,
} from 'renderer/Ephemeris/NightPlot';
import {
  useClock,
  useKeyword,
  useObservatory,
  useTccKeywords,
} from 'renderer/hooks';
import { getNumber } from 'renderer/keywords';
import { splitPair } from 'renderer/Slew/angles';
import type { Position } from 'renderer/Slew/horizontal';
import Input from 'renderer/Slew/Input';
import { getLimits } from 'renderer/Slew/target';
import { airmass, lmst, toDms, toHms, toShortHms, toUtc } from 'renderer/tcc';
import {
  changeRa,
  getAltitudes,
  getAltitudeWarning,
  getObservation,
  parseDec,
  parseMinutes,
  parseRa,
  parseStart,
  type RaInput,
  type Start,
} from './calculator';

const TITLE = 'Altitude calculator';

const STARTS: Record<Start, string> = { now: 'Now', utc: 'UTC', lmst: 'LMST' };

const MINUTES = ['0', '15', '30', '45', '60', '90', '120', '180'];

const ROW = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: 1.5,
  alignItems: 'start',
} as const;

const formatDegrees = (value: number | undefined) =>
  value === undefined ? '-' : `${value.toFixed(2)}°`;

interface CalculatorProps {
  observatory: string;
  site: ObservatorySite;
}

function Calculator({ observatory, site }: CalculatorProps) {
  const { now, warning: clockWarning } = useClock();
  const [ra, setRa] = React.useState<RaInput>({ text: '', isHours: false });
  const [dec, setDec] = React.useState('');
  const [start, setStart] = React.useState<Start>('now');
  const [startText, setStartText] = React.useState('');
  const [minutes, setMinutes] = React.useState('0');
  const configuration = useKeyword('jaeger.configuration_loaded');
  const limits = getLimits(
    useTccKeywords(['tcc.AzLim', 'tcc.AltLim', 'tcc.RotLim'])
  );
  const limit = limits.alt?.[0];

  const parsedRa = parseRa(ra);
  const parsedDec = parseDec(dec);
  const parsedStart = parseStart(start, startText, now, site.longitude);
  const parsedMinutes = parseMinutes(minutes);
  const time =
    parsedStart.value === undefined || parsedMinutes.value === undefined
      ? undefined
      : parsedStart.value + parsedMinutes.value * 60;

  const target = React.useMemo<Position | undefined>(
    () =>
      parsedRa.value === undefined || parsedDec.value === undefined
        ? undefined
        : [parsedRa.value, parsedDec.value],
    [parsedRa.value, parsedDec.value]
  );
  const result =
    target && time !== undefined
      ? getObservation(target, observatory, site, time)
      : undefined;
  const warning = result && getAltitudeWarning(result.alt, limit);
  const severity = warning ? 'error' : 'normal';

  // Without a valid time the plot is that of the current night.
  const noon = getNoon(time ?? now, site.longitude);
  const night = React.useMemo(() => getNight(noon, site), [noon, site]);
  const series = React.useMemo<NightSeries[]>(
    () => [
      ...(target
        ? [
            {
              id: 'target',
              label: 'Target',
              data: getAltitudes(target, observatory, night),
            },
          ]
        : []),
      {
        id: 'moon',
        label: 'Moon',
        dash: MOON_DASH,
        data: night.samples.map(({ moon }) => moon),
      },
    ],
    [target, observatory, night]
  );

  // The boresight, in degrees.
  const field = [getNumber(configuration, 3), getNumber(configuration, 4)];
  const hasField =
    parseRa({ text: String(field[0]), isHours: false }).value !== undefined &&
    parseDec(String(field[1])).value !== undefined;

  /** Both coordinates are often copied together. */
  const handlePaste = (event: React.ClipboardEvent) => {
    const pair = splitPair(event.clipboardData.getData('text'));
    if (!pair) return;
    event.preventDefault();
    // Two decimal numbers are always in degrees.
    const isHours = !pair.every((value) => /^[+-]?[\d.]+$/.test(value));
    setRa({ text: pair[0], isHours });
    setDec(pair[1]);
  };

  const handleStart = (value: string) => {
    setStart(value as Start);
    // The user only has to change the current time.
    setStartText(
      value === 'utc'
        ? toUtc(now).slice(11)
        : value === 'lmst'
          ? toShortHms(lmst(now, site.longitude))
          : ''
    );
  };

  const local = time === undefined ? undefined : getLocal(time, site.timeZone);
  const skyFields: [string, React.ReactNode][] = [
    [
      'Altitude',
      <Value key='alt' severity={severity}>
        {formatDegrees(result?.alt)}
      </Value>,
    ],
    ['Azimuth', <Value key='az'>{formatDegrees(result?.az)}</Value>],
    [
      'Hour angle',
      <Value key='ha'>
        {result?.hourAngle === undefined ? '-' : toShortHms(result.hourAngle)}
      </Value>,
    ],
    [
      'Airmass',
      <Value key='airmass' severity={severity}>
        {result && result.alt > 0 ? airmass(result.alt).toFixed(3) : '-'}
      </Value>,
    ],
  ];
  const timeFields: [string, string][] = [
    ['UTC', time === undefined ? '-' : toUtc(time)],
    [
      local ? `Local (${local.zone})` : 'Local',
      local ? `${local.date} ${local.time}` : '-',
    ],
    ['LMST', time === undefined ? '-' : toShortHms(lmst(time, site.longitude))],
    [
      'Sun altitude',
      formatDegrees(
        time === undefined ? undefined : getAltitude('sun', time, site)
      ),
    ],
    [
      'Moon altitude',
      formatDegrees(
        time === undefined ? undefined : getAltitude('moon', time, site)
      ),
    ],
    ['Moon distance', formatDegrees(result?.moonDistance)],
    [
      'Moon illumination',
      time === undefined
        ? '-'
        : `${(getMoonPhase(time).illumination * 100).toFixed(0)} %`,
    ],
  ];

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>{TITLE}</WindowTitle>
        <Typography variant='caption' color='textSecondary' sx={{ pr: 1 }}>
          {observatory}
        </Typography>
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Box
          sx={{
            display: 'grid',
            // The first one is wider, for the buttons with the minutes.
            gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 4fr)',
            gap: 1.5,
          }}
        >
          <Panel
            title='Target'
            note='ICRS'
            actions={
              <Tooltip title='Use the coordinates of the design loaded in jaeger'>
                <span>
                  <Button
                    size='small'
                    disabled={!hasField}
                    onClick={() => {
                      setRa({ text: String(field[0]), isHours: false });
                      setDec(String(field[1]));
                    }}
                  >
                    Loaded design
                  </Button>
                </span>
              </Tooltip>
            }
          >
            {/* The first one also has the button with the units. */}
            <Box
              sx={{
                ...ROW,
                gridTemplateColumns: 'minmax(0, 6fr) minmax(0, 5fr)',
              }}
            >
              <Input
                label='RA'
                placeholder={ra.isHours ? 'hh:mm:ss' : 'Degrees'}
                value={ra.text}
                onChange={(text) => setRa((last) => changeRa(last, text))}
                unit={
                  <Tooltip title='Change between hours and degrees'>
                    <Button
                      size='small'
                      aria-label={`RA in ${ra.isHours ? 'hours' : 'degrees'}`}
                      onClick={() => setRa({ ...ra, isHours: !ra.isHours })}
                      sx={{ minWidth: 0, mr: -0.75 }}
                    >
                      {ra.isHours ? 'Hours' : 'Deg'}
                    </Button>
                  </Tooltip>
                }
                onPaste={handlePaste}
                error={parsedRa.error}
                // The other format, to see how it was understood.
                helperText={
                  parsedRa.value === undefined
                    ? ' '
                    : `${toHms(parsedRa.value)} = ${parsedRa.value.toFixed(5)}°`
                }
              />
              <Input
                label='Dec'
                placeholder='dd:mm:ss'
                unit='°'
                value={dec}
                onChange={setDec}
                onPaste={handlePaste}
                error={parsedDec.error}
                helperText={
                  parsedDec.value === undefined
                    ? ' '
                    : `${toDms(parsedDec.value)} = ${parsedDec.value.toFixed(5)}°`
                }
              />
            </Box>
          </Panel>
          <Panel
            title='Position'
            // Here it does not change the height of the window.
            note={
              warning && (
                <Box component='span' role='alert' sx={{ color: 'error.main' }}>
                  {warning}
                </Box>
              )
            }
          >
            {skyFields.map(([label, value]) => (
              <Field key={label} label={label}>
                {value}
              </Field>
            ))}
          </Panel>
          <Panel title='Time'>
            <Stack spacing={1.5}>
              <SegmentedControl
                label='Start'
                options={STARTS}
                value={start}
                onChange={handleStart}
              />
              <Box sx={ROW}>
                <Input
                  label={start === 'now' ? 'Start' : `Start, ${STARTS[start]}`}
                  placeholder={start === 'now' ? 'Now' : 'hh:mm:ss'}
                  disabled={start === 'now'}
                  value={startText}
                  onChange={setStartText}
                  error={parsedStart.error}
                />
                <Input
                  label='Minutes later'
                  value={minutes}
                  onChange={setMinutes}
                  error={parsedMinutes.error}
                  unit='min'
                />
              </Box>
              <SegmentedControl
                label='Minutes later'
                options={Object.fromEntries(MINUTES.map((n) => [n, n]))}
                value={minutes.trim()}
                onChange={setMinutes}
              />
            </Stack>
          </Panel>
          <Panel
            title='At that time'
            note={
              clockWarning && (
                <Box component='span' sx={{ color: 'warning.main' }}>
                  {clockWarning}
                </Box>
              )
            }
          >
            {timeFields.map(([label, value]) => (
              <Field key={label} label={label}>
                <Value>{value}</Value>
              </Field>
            ))}
          </Panel>
        </Box>
        <Box sx={{ mt: 1.5, height: 240, display: 'grid' }}>
          <NightPlot
            night={night}
            series={series}
            // It only changes once per minute.
            time={Math.floor((time ?? now) / 60) * 60}
            timeLabel={time === undefined ? 'Now' : 'Observation'}
            isAboveHorizon
            limit={limit}
          />
        </Box>
      </WindowContent>
    </>
  );
}

/** The altitude of a target at the observatory, now or some time later. */
export default function AltitudeCalculator() {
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
        <Calculator key={observatory} observatory={observatory} site={site} />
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
