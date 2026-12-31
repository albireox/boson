/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Mcp.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { RefreshCw } from 'lucide-react';
import { openWindow } from 'renderer/api';
import {
  BosonHeader,
  CommandButton,
  CommandIconButton,
  Field,
  ObservatoryWindow,
  Panel,
  StatusBadge,
  Value,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { getGang } from 'renderer/gangStatus';
import { useIsCurrent, useKeywords, useNow } from 'renderer/hooks';
import { getFlag, getNumber, getString } from 'renderer/keywords';
import { type Interlocks, STATUS_COMMAND, useInterlocks } from 'renderer/plc';
import { ACKNOWLEDGE_COMMAND } from './commands';
import Counterweights from './Counterweights';
import Diagram from './Diagram';
import FlatField from './FlatField';
import SemaphoreField from './SemaphoreField';
import {
  getAlive,
  getCounterweights,
  getEnclosure,
  getFiducialsVersion,
  getInstrument,
  getLamp,
  getPetals,
  getWindscreen,
  type Keywords,
  LAMP_IDS,
} from './status';

const KEYWORDS = [
  'mcp.HgCdLamp',
  'mcp.HgCdLampCommandedOn',
  'mcp.NeLamp',
  'mcp.NeLampCommandedOn',
  'mcp.UVLampCommandedOn',
  'mcp.aliveAt',
  'mcp.apogeeGang',
  'mcp.azFiducialVersion',
  'mcp.cwPositions',
  'mcp.cwStatus',
  'mcp.ffLamp',
  'mcp.ffLampCommandedOn',
  'mcp.ffsCommandedOpen',
  'mcp.ffsStatus',
  'mcp.goodFiducialVersions',
  'mcp.instrumentNum',
  'mcp.instrumentNumConsistent',
  'mcp.mcpVersion',
  'mcp.needIack',
  'mcp.plcVersion',
  'mcp.semaphoreOwner',
  'mcp.whtLampCommandedOn',
  'tcc.AxePos',
  'tcc.AxisCmdState',
];

/** How often it checks if the petals take too long to move, in milliseconds. */
const PETALS_INTERVAL = 5000;

const AXES = [
  { title: 'Azimuth', name: 'azimuth', brake: 'az_brake' },
  { title: 'Altitude', name: 'altitude', brake: 'alt_brake' },
  { title: 'Rotator', name: 'rotator', brake: null },
];

interface AxesProps {
  keywords: Keywords;
  interlocks: Interlocks;
}

function Axes({ keywords, interlocks }: AxesProps) {
  const isCurrent = useIsCurrent();

  const getInterlock = (name: string, brake: string | null) => {
    const state = interlocks.getState(name);
    // The most common reason why it cannot move.
    if (brake && interlocks.getState(`${brake}_en_stat`)) {
      return <StatusBadge text='Brake on' color='warning' />;
    }
    if (state === undefined) return <StatusBadge text='Unknown' />;
    return state ? (
      <StatusBadge text='Can move' color='success' />
    ) : (
      <StatusBadge text='Blocked' color='error' />
    );
  };

  return (
    <Panel
      title='Axes'
      actions={
        <Stack direction='row' spacing={0.75}>
          <Button size='small' onClick={() => openWindow('fiducials')}>
            Fiducials
          </Button>
          <Button size='small' onClick={() => openWindow('interlocks')}>
            Interlocks
          </Button>
        </Stack>
      }
    >
      {AXES.map(({ title, name, brake }, index) => {
        const position = getNumber(keywords['tcc.AxePos'], index);
        return (
          <Field key={name} label={title}>
            <Value current={isCurrent(keywords['tcc.AxisCmdState'])}>
              {getString(keywords['tcc.AxisCmdState'], index) ?? 'Unknown'}
            </Value>
            <Value
              current={isCurrent(keywords['tcc.AxePos'])}
              sx={{ minWidth: 52 }}
            >
              {position === undefined ? '?' : `${position.toFixed(1)}°`}
            </Value>
            {getInterlock(name, brake)}
          </Field>
        );
      })}
    </Panel>
  );
}

interface StatusProps extends AxesProps {
  /** Only the keywords that are reliable. */
  current: Keywords;
}

function Status({ keywords, current, interlocks }: StatusProps) {
  const isCurrent = useIsCurrent();
  const now = useNow(10_000);
  const get = (name: string) => keywords[`mcp.${name}`];

  const alive = getAlive(get('aliveAt'), now, isCurrent(get('aliveAt')));
  const gang = getGang(get('apogeeGang'));
  const instrument = getInstrument(
    get('instrumentNum'),
    get('instrumentNumConsistent')
  );
  const enclosure = getEnclosure(interlocks);
  const azimuth = getWindscreen([
    { side: 'CW', isTouched: interlocks.getState('az_bump_cw') },
    { side: 'CCW', isTouched: interlocks.getState('az_bump_ccw') },
  ]);
  const altitude = getWindscreen([
    { side: 'up', isTouched: interlocks.getState('alt_bump_up') },
    { side: 'down', isTouched: interlocks.getState('alt_bump_dn') },
  ]);

  return (
    <Panel title='Status' fill>
      {/* As tall as the panels at its side. */}
      <Stack sx={{ height: '100%', justifyContent: 'space-between' }}>
        <Field label='MCP'>
          <Value severity={alive.severity}>{alive.text}</Value>
        </Field>
        <SemaphoreField keywords={keywords} />
        <Field label='Gang connector'>
          <Value
            severity={gang.severity}
            current={isCurrent(get('apogeeGang'))}
          >
            {gang.text}
          </Value>
        </Field>
        <Field label='Instrument'>
          <Value
            severity={instrument.severity}
            current={isCurrent(get('instrumentNum'))}
          >
            {instrument.text}
          </Value>
        </Field>
        <Field label='Enclosure'>
          <Value severity={enclosure.severity}>{enclosure.text}</Value>
        </Field>
        <Field label='Windscreen, azimuth'>
          <Value severity={azimuth.severity}>{azimuth.text}</Value>
        </Field>
        <Field label='Windscreen, altitude'>
          <Value severity={altitude.severity}>{altitude.text}</Value>
        </Field>
        <Counterweights counterweights={getCounterweights(current)} />
      </Stack>
    </Panel>
  );
}

function Versions({ keywords }: { keywords: Keywords }) {
  const isCurrent = useIsCurrent();
  const mcp = keywords['mcp.mcpVersion'];
  const plc = keywords['mcp.plcVersion'];
  const azimuth = keywords['mcp.azFiducialVersion'];
  const fiducials = getFiducialsVersion(
    azimuth,
    keywords['mcp.goodFiducialVersions']
  );

  return (
    <Panel title='Versions'>
      <Field label='MCP'>
        <Value current={isCurrent(mcp)}>{getString(mcp) ?? 'Unknown'}</Value>
      </Field>
      <Field label='PLC'>
        <Value current={isCurrent(plc)}>{getString(plc) ?? 'Unknown'}</Value>
      </Field>
      <Field label='Fiducials'>
        <Value severity={fiducials.severity} current={isCurrent(azimuth)}>
          {fiducials.text}
        </Value>
      </Field>
    </Panel>
  );
}

function McpView() {
  const keywords: Keywords = useKeywords(KEYWORDS);
  const interlocks = useInterlocks();
  const isCurrent = useIsCurrent();

  // The state of the devices is not known until the MCP sends it.
  const current: Keywords = Object.fromEntries(
    Object.entries(keywords).map(([name, keyword]) => [
      name,
      isCurrent(keyword) ? keyword : undefined,
    ])
  );
  const petalsKeyword = current['mcp.ffsStatus'];
  // Only to know if they take too long.
  const isMoving = getPetals(petalsKeyword, 0).includes('moving');
  const now = useNow(isMoving ? PETALS_INTERVAL : null);
  const petals = getPetals(petalsKeyword, now);
  const lamps = LAMP_IDS.map((id) => getLamp(id, current));
  const needsAcknowledge = getFlag(current['mcp.needIack']) === true;

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>MCP</WindowTitle>
        <CommandIconButton
          Icon={RefreshCw}
          label='Update the status'
          runningLabel='Updating the status'
          command={STATUS_COMMAND}
        />
      </BosonHeader>
      <WindowContent sx={{ p: 2 }}>
        {needsAcknowledge && (
          <Alert
            severity='warning'
            sx={{ mb: 1.5 }}
            action={
              <CommandButton size='small' command={ACKNOWLEDGE_COMMAND}>
                Acknowledge
              </CommandButton>
            }
          >
            The MCP has restarted. It does not move the telescope until this is
            acknowledged.
          </Alert>
        )}
        {/* Two rows, so that the panels of both columns are aligned. */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 1.5,
          }}
        >
          <Box sx={{ position: 'relative', alignSelf: 'center' }}>
            <Diagram petals={petals} lamps={lamps} />
            {petals.every((petal) => petal === 'unknown') && (
              // Between the lamps, so that the height of the window does not change.
              <Typography
                variant='body2'
                color='textSecondary'
                sx={{
                  position: 'absolute',
                  bottom: 0,
                  left: '18%',
                  right: '18%',
                  textAlign: 'center',
                }}
              >
                The state is not known. Use the button at the top to update it.
              </Typography>
            )}
          </Box>
          <FlatField
            petals={petals}
            isCommandedOpen={getFlag(current['mcp.ffsCommandedOpen'])}
            lamps={lamps}
            interlocks={interlocks}
          />
          <Status
            keywords={keywords}
            current={current}
            interlocks={interlocks}
          />
          <Stack spacing={1.5}>
            <Axes keywords={keywords} interlocks={interlocks} />
            <Versions keywords={keywords} />
          </Stack>
        </Box>
      </WindowContent>
    </>
  );
}

/** The motion control processor of the telescope at APO. */
export default function Mcp() {
  return (
    <ObservatoryWindow title='MCP' observatory='APO'>
      <McpView />
    </ObservatoryWindow>
  );
}
