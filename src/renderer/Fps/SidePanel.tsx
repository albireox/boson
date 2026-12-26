/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: SidePanel.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import React from 'react';
import {
  CommandIconButton,
  StatusBadge,
  type StatusColor,
} from 'renderer/components';
import {
  type FpsState,
  getConfigurationId,
  getFpsCold,
  getFpsState,
  isFpsMoving,
} from 'renderer/fpsStatus';
import { useNow } from 'renderer/hooks';
import { getBoolean, getNumber } from 'renderer/keywords';
import Details, { type FpsData } from './Details';
import { formatTime } from './format';
import {
  getActiveAlerts,
  getAlertTone,
  getPowerTone,
  getSensors,
  getSensorsNote,
  type Keywords,
  RELAYS,
} from './ieb';
import { getPositionerName } from './items';
import { SEXTANTS } from './layout';
import {
  areOutdated,
  getLastDate,
  POSITIONER_STATES,
  type PositionerState,
} from './positioners';
import PowerButtons from './PowerButtons';
import { getProgress } from './progress';
import ToneSwatch, { getTextColor } from 'renderer/components/ToneSwatch';

const FPS_STATES: Record<FpsState, { text: string; color?: StatusColor }> = {
  locked: { text: 'Locked', color: 'error' },
  moving: { text: 'Moving', color: 'warning' },
  folded: { text: 'Folded', color: 'success' },
  configured: { text: 'Configured' },
};

/** States for which the list of positioners is shown. */
const LISTED: PositionerState[] = [
  'collided',
  'notReady',
  'disabled',
  'offline',
  'missing',
];
/** More than these are the result of a wider problem, such as a sextant without power. */
const MAX_LISTED = 24;

interface SectionProps {
  title: string;
  /** At the right of the title. */
  note?: string;
  /** A button after the note. */
  action?: React.ReactNode;
  children: React.ReactNode;
}

function Section({ title, note, action, children }: SectionProps) {
  return (
    <Box component='section' sx={{ breakInside: 'avoid', pb: 2 }}>
      <Stack
        direction='row'
        sx={{
          justifyContent: 'space-between',
          alignItems: 'baseline',
          pb: 0.5,
        }}
      >
        <Typography variant='overline' component='h2' color='textSecondary'>
          {title}
        </Typography>
        <Stack direction='row' spacing={0.5} sx={{ alignItems: 'center' }}>
          {note && (
            <Typography variant='caption' color='textSecondary'>
              {note}
            </Typography>
          )}
          {/* Without changing the height of the title. */}
          {action && <Box sx={{ my: -1, mr: -0.75 }}>{action}</Box>}
        </Stack>
      </Stack>
      {children}
    </Box>
  );
}

interface KeywordsProps {
  keywords: Keywords;
  /** Only those with a reliable value. */
  currentKeywords: Keywords;
}

function Overview({ keywords, currentKeywords }: KeywordsProps) {
  const state = getFpsState(
    keywords['jaeger.fps_status'],
    keywords['jaeger.folded'],
    keywords['jaeger.locked']
  );
  const configurationId = getConfigurationId(
    keywords['jaeger.configuration_loaded']
  );
  const hasId = state === 'configured' && configurationId !== undefined;
  const status = currentKeywords['jaeger.fps_status'];
  const now = useNow(isFpsMoving(status) ? 500 : null);
  const progress = getProgress(
    {
      status,
      move: keywords['jaeger.move_time'],
      file: keywords['jaeger.trajectory_dump_file'],
    },
    now
  );
  const cold = getFpsCold(keywords['jaeger.fps_status']);
  const isStateCurrent = [
    'jaeger.fps_status',
    'jaeger.folded',
    'jaeger.locked',
  ].every((name) => !keywords[name] || currentKeywords[name]);
  const isIdCurrent =
    currentKeywords['jaeger.configuration_loaded'] !== undefined;
  const alerts = getActiveAlerts(keywords);
  const currentAlerts = getActiveAlerts(currentKeywords);

  return (
    <Stack
      direction='row'
      role='status'
      sx={{
        position: 'relative',
        flexWrap: 'wrap',
        gap: 0.75,
        pb: 2,
        breakInside: 'avoid',
      }}
    >
      <Stack
        direction='row'
        // With the ID or the time left they use the whole row, so that it is at the right.
        sx={{
          flexWrap: 'wrap',
          gap: 0.75,
          width: hasId || progress ? '100%' : undefined,
        }}
      >
        {state ? (
          <StatusBadge
            text={FPS_STATES[state].text}
            color={isStateCurrent ? FPS_STATES[state].color : undefined}
          />
        ) : (
          <StatusBadge text='Unknown' />
        )}
        {cold && (
          <StatusBadge
            text={cold}
            color={isStateCurrent ? 'warning' : undefined}
          />
        )}
        {progress && (
          <Typography
            variant='caption'
            // It would be announced each second.
            aria-live='off'
            sx={{ ml: 'auto', alignSelf: 'center', whiteSpace: 'nowrap' }}
          >
            {progress.left} s left
          </Typography>
        )}
        {hasId && (
          <Tooltip title='Configuration ID'>
            <Typography
              variant='caption'
              component='span'
              sx={{
                fontFamily: 'fontFamilyMono',
                color: isIdCurrent ? undefined : 'text.disabled',
                display: 'inline-flex',
                alignItems: 'center',
                ml: 'auto',
                px: 1,
                border: 1,
                borderColor: 'divider',
                borderRadius: 0.5,
              }}
            >
              {configurationId}
            </Typography>
          </Tooltip>
        )}
      </Stack>
      {alerts.map((alert) => (
        <StatusBadge
          key={alert.label}
          text={alert.label}
          color={currentAlerts.includes(alert) ? alert.tone : undefined}
        />
      ))}
      {progress && (
        <LinearProgress
          variant='determinate'
          aria-label='Progress of the trajectory'
          value={progress.percent}
          // In the space below, so that the height does not change with each movement.
          sx={{ position: 'absolute', left: 0, right: 0, bottom: 7, height: 4 }}
        />
      )}
    </Stack>
  );
}

/** Time to receive the positions after a movement, in milliseconds. */
const POSITIONS_DELAY = 5000;

/** Whether it has been true for some time. */
function useDelayed(value: boolean, delay: number) {
  const [isDelayed, setIsDelayed] = React.useState(false);
  React.useEffect(() => {
    if (!value) return undefined;
    const timer = window.setTimeout(() => setIsDelayed(true), delay);
    return () => {
      window.clearTimeout(timer);
      setIsDelayed(false);
    };
  }, [value, delay]);
  return value && isDelayed;
}

interface PositionersProps {
  data: FpsData;
  onHighlight: (state: PositionerState | null) => void;
  /** Without a positioner it goes back to all of them. */
  onSelect: (id: number | undefined) => void;
}

function Positioners({ data, onHighlight, onSelect }: PositionersProps) {
  const { layout, positioners, keywords, currentKeywords } = data;

  // Those in the diagram, and any others that jaeger knows.
  const byState = React.useMemo(() => {
    const ids = new Set([
      ...layout.positioners.map(({ id }) => id),
      ...positioners.keys(),
    ]);
    const groups = new Map<PositionerState, number[]>();
    for (const id of [...ids].sort((a, b) => a - b)) {
      const state = positioners.get(id)?.state ?? 'unknown';
      groups.set(state, [...(groups.get(state) ?? []), id]);
    }
    return groups;
  }, [layout, positioners]);

  const extra = React.useMemo(() => {
    const known = new Set(layout.positioners.map(({ id }) => id));
    return [...positioners.keys()].filter((id) => !known.has(id));
  }, [layout, positioners]);

  const date = getLastDate(positioners);
  // While they move the positions cannot be updated.
  const outdated = useDelayed(
    !isFpsMoving(currentKeywords['jaeger.fps_status']) &&
      areOutdated(positioners, keywords['jaeger.move_time']),
    POSITIONS_DELAY
  );

  return (
    <Section title='Positioners' note={formatTime(date)}>
      {outdated && (
        <Typography variant='body2' sx={{ color: 'warning.main', pb: 0.5 }}>
          They have moved since then. Update the status to see their positions.
        </Typography>
      )}
      {(Object.keys(POSITIONER_STATES) as PositionerState[]).map((state) => {
        const ids = byState.get(state) ?? [];
        const isAlwaysShown = ['ready', 'disabled', 'collided'].includes(state);
        if (ids.length === 0 && !isAlwaysShown) return null;

        const { label, tone } = POSITIONER_STATES[state];
        const isListed = LISTED.includes(state) && ids.length <= MAX_LISTED;
        return (
          <Box
            key={state}
            onPointerEnter={() => ids.length > 0 && onHighlight(state)}
            onPointerLeave={() => onHighlight(null)}
            sx={{
              mx: -0.75,
              px: 0.75,
              py: 0.25,
              borderRadius: 0.5,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          >
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
              <ToneSwatch tone={tone} />
              <Typography variant='body2' sx={{ flexGrow: 1 }}>
                {label}
              </Typography>
              <Typography variant='caption'>{ids.length}</Typography>
            </Stack>
            {isListed && ids.length > 0 && (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', pl: 1.75 }}>
                {ids.map((id) => (
                  <Button
                    key={id}
                    variant='text'
                    size='small'
                    onClick={() => onSelect(id)}
                    sx={{ px: 0.5, py: 0 }}
                  >
                    {getPositionerName(id)}
                  </Button>
                ))}
              </Box>
            )}
          </Box>
        );
      })}
      {extra.length > 0 && (
        <Typography variant='body2' sx={{ color: 'warning.main', pt: 0.5 }}>
          Not in the diagram: {extra.map(getPositionerName).join(', ')}
        </Typography>
      )}
    </Section>
  );
}

/** What has power in each sextant, as a table with colours. */
function Power({ keywords }: { keywords: Keywords }) {
  const sync = getBoolean(keywords['jaeger.power_sync']);

  return (
    <Section
      title='Power'
      note={sync === undefined ? undefined : `SYNC ${sync ? 'on' : 'off'}`}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '1fr repeat(6, 24px)',
          rowGap: 0.5,
          alignItems: 'center',
          justifyItems: 'center',
        }}
      >
        <span />
        {SEXTANTS.map((sextant) => (
          <Typography key={sextant} variant='caption' color='textSecondary'>
            {sextant}
          </Typography>
        ))}
        {RELAYS.map(({ keyword, label, name }) => (
          <React.Fragment key={keyword}>
            <Typography variant='body2' sx={{ justifySelf: 'start' }}>
              {label}
            </Typography>
            {SEXTANTS.map((sextant) => {
              const tone = getPowerTone(keywords[keyword], sextant);
              const text = { success: 'on', off: 'off', unknown: 'unknown' };
              const title = `${name}${sextant} ${text[tone]}`;
              return (
                <Tooltip key={sextant} title={title}>
                  <Box role='img' aria-label={title} sx={{ p: 0.5 }}>
                    <ToneSwatch tone={tone} />
                  </Box>
                </Tooltip>
              );
            })}
          </React.Fragment>
        ))}
      </Box>
      <PowerButtons />
    </Section>
  );
}

function Value({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <Stack
      direction='row'
      sx={{ justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}
    >
      <Typography variant='body2' noWrap>
        {label}
      </Typography>
      <Typography variant='caption' noWrap sx={{ color, flexShrink: 0 }}>
        {value}
      </Typography>
    </Stack>
  );
}

function Sensors({ keywords, currentKeywords }: KeywordsProps) {
  const note = getSensorsNote(
    keywords['jaeger.temperature'],
    currentKeywords['jaeger.temperature'] !== undefined
  );

  return (
    <Section title='IEB' note={note}>
      {getSensors(keywords).map((sensor) => {
        const { label, name, description, value, unit, tone } = sensor;
        return (
          <Tooltip
            key={name}
            title={`${name}: ${description}`}
            placement='left'
          >
            <div>
              <Value
                label={label}
                value={
                  value === undefined ? '?' : `${value.toFixed(1)} ${unit}`
                }
                color={
                  currentKeywords[sensor.keyword]
                    ? getTextColor(tone)
                    : 'text.disabled'
                }
              />
            </div>
          </Tooltip>
        );
      })}
    </Section>
  );
}

/**
 * Report the power and the temperature of the IEB of the FVC, and whether its NUC responds.
 * The second one is for all the NUCs, since `fliswarm status` cannot select one.
 */
const FVC_STATUS_COMMANDS = ['jaeger fvc status', 'fliswarm status'] as const;

/** The camera values are updated by themselves, but those of its IEB only on request. */
function FvcSection({ data }: { data: FpsData }) {
  const { fvc, keywords, currentKeywords } = data;
  const name = 'jaeger.fvc_temperature';
  const isCurrent = currentKeywords[name] !== undefined;
  // The camera has not sent its status for some time.
  const cameraColor =
    fvc.tone === 'unknown' || fvc.summary === 'No data' || fvc.tone === 'off'
      ? 'text.disabled'
      : undefined;

  const format = (value: number | undefined, digits: number, unit: string) =>
    value === undefined ? '?' : `${value.toFixed(digits)} ${unit}`;
  const formatPower = (power: boolean | undefined) =>
    power === undefined ? 'Unknown' : power ? 'On' : 'Off';
  const getPowerColor = (power: boolean | undefined) =>
    power === undefined ? 'text.disabled' : undefined;

  return (
    <Section
      title='FVC'
      note={getSensorsNote(keywords[name], isCurrent)}
      action={
        <CommandIconButton
          Icon={RefreshCw}
          label='Update the power, the temperature of the IEB, and the NUC'
          runningLabel='Updating the FVC'
          command={FVC_STATUS_COMMANDS}
        />
      }
    >
      <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
        <ToneSwatch tone={fvc.tone} />
        <Typography variant='body2' sx={{ flexGrow: 1 }}>
          {fvc.text}
        </Typography>
        {fvc.exposureTime !== undefined && (
          <Typography variant='caption'>
            {format(fvc.exposureTime, 1, 's')}
          </Typography>
        )}
      </Stack>
      <Value
        label='CCD'
        value={format(fvc.ccdTemperature, 1, '°C')}
        color={cameraColor}
      />
      <Value
        label='Base'
        value={format(fvc.baseTemperature, 1, '°C')}
        color={cameraColor}
      />
      <Value
        label='IEB'
        value={format(getNumber(keywords[name]), 1, '°C')}
        color={isCurrent ? undefined : 'text.disabled'}
      />
      <Value
        label='Camera power'
        value={formatPower(fvc.power)}
        color={getPowerColor(fvc.power)}
      />
      <Value
        label='NUC power'
        value={formatPower(fvc.computerPower)}
        color={getPowerColor(fvc.computerPower)}
      />
      <Value
        label='NUC'
        value={fvc.computer.text}
        color={
          fvc.computer.tone === 'unknown'
            ? 'text.disabled'
            : getTextColor(fvc.computer.tone)
        }
      />
    </Section>
  );
}

/** Only at APO. */
function Chiller({ keywords, currentKeywords }: KeywordsProps) {
  const getText = (name: string, unit: string) => {
    const value = getNumber(keywords[`jaeger.chiller_${name}_value`]);
    const target = getNumber(keywords[`jaeger.chiller_${name}_setpoint`]);
    if (value === undefined) return undefined;
    const text = `${value.toFixed(1)} ${unit}`;
    return target === undefined ? text : `${text} (${target.toFixed(1)})`;
  };
  const temperature = getText('temperature', '°C');
  const flow = getText('flow', 'l/min');
  if (!temperature && !flow) return null;

  return (
    <Section title='Chiller' note='Value (set point)'>
      <Value
        label='Temperature'
        value={temperature ?? '?'}
        color={
          currentKeywords['jaeger.chiller_temperature_value']
            ? getTextColor(
                getAlertTone(currentKeywords, [
                  'jaeger.alert_chiller_dew_point',
                ])
              )
            : 'text.disabled'
        }
      />
      <Value
        label='Flow'
        value={flow ?? '?'}
        color={
          currentKeywords['jaeger.chiller_flow_value']
            ? undefined
            : 'text.disabled'
        }
      />
    </Section>
  );
}

interface SidePanelProps extends PositionersProps {
  selected?: number;
}

export default function SidePanel(props: SidePanelProps) {
  const { data, selected, ...rest } = props;
  const { keywords, currentKeywords } = data;

  return (
    <Box sx={{ columnWidth: 226, columnGap: 3 }}>
      <Overview keywords={keywords} currentKeywords={currentKeywords} />
      {selected !== undefined && (
        <Section title='Selected'>
          <Details item={{ kind: 'positioner', id: selected }} data={data} />
          <Button
            size='small'
            startIcon={<ArrowLeft size={14} />}
            onClick={() => rest.onSelect(undefined)}
            sx={{ mt: 1 }}
          >
            Show all positioners
          </Button>
        </Section>
      )}
      <Positioners data={data} {...rest} />
      <Power keywords={currentKeywords} />
      <Sensors keywords={keywords} currentKeywords={currentKeywords} />
      <Chiller keywords={keywords} currentKeywords={currentKeywords} />
      <FvcSection data={data} />
    </Box>
  );
}
