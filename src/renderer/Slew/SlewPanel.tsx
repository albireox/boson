/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: SlewPanel.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { Telescope } from 'lucide-react';
import React from 'react';
import {
  CommandButton,
  CommandText,
  Field,
  Panel,
  Value,
} from 'renderer/components';
import {
  useAngleFormat,
  useNow,
  useObservatory,
  useTccKeywords,
} from 'renderer/hooks';
import {
  airmass,
  type AngleFormat,
  formatAlternative,
  formatCoordinate,
  toShortHms,
} from 'renderer/tcc';
import { splitPair } from './angles';
import HistoryMenu from './HistoryMenu';
import { getHorizontal } from './horizontal';
import Input from './Input';
import Options from './Options';
import { getSystems } from './systems';
import {
  changeFirstCoordinate,
  changeSystem,
  DEFAULT_TARGET,
  getAvailable,
  getDefaultTarget,
  getLimits,
  getSlew,
  type Limits,
  type NumericField,
  type Rotation,
  ROTATIONS,
  type Slew,
  STOP_COMMAND,
  type Target,
} from './target';
import useHistory from './useHistory';
import useWarnings from './useWarnings';

const ROTATION_HELP: Record<Rotation, string> = {
  object: 'Angle of the object in the instrument',
  horizon: 'Angle of the horizon in the instrument',
  mount: 'Fixed angle of the rotator',
  none: 'The rotator stays where it is',
};

const ROW = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: 1.5,
  alignItems: 'start',
} as const;

/** Why the telescope may not get there. */
function getAltitudeWarning(alt: number, limits: Limits) {
  if (alt < 0) return 'The target is below the horizon.';
  const min = limits.alt?.[0];
  return min !== undefined && alt < min
    ? `The target is below the altitude limit, ${min}°.`
    : undefined;
}

interface PreviewProps {
  slew: Slew;
  observatory: string;
  limits: Limits;
}

/** The target as it was understood, and where it is now in the sky. */
function Preview({ slew, observatory, limits }: PreviewProps) {
  const seconds = useNow(1000) / 1000;
  const format = useAngleFormat();
  const { system, position, equinox } = slew;
  const sky =
    position &&
    getHorizontal(system.name, position, equinox, observatory, seconds);
  const warning = sky && getAltitudeWarning(sky.alt, limits);

  return (
    <Box>
      {system.axes.map((axis, index) => {
        const value = position?.[index];
        return (
          <Field key={axis} label={axis}>
            <Value>
              {value === undefined
                ? '-'
                : `${formatCoordinate(value, axis, format).text}  `}
              {value !== undefined && (
                <Box component='span' sx={{ color: 'text.secondary' }}>
                  {formatAlternative(value, axis, format)}
                </Box>
              )}
            </Value>
          </Field>
        );
      })}
      {/* Unless they are the coordinates of the target. */}
      {system.axes[1] !== 'Alt' && (
        <Field label='Az, alt'>
          <Value severity={warning ? 'error' : 'normal'}>
            {sky ? `${sky.az.toFixed(2)}°, ${sky.alt.toFixed(2)}°` : '-'}
          </Value>
        </Field>
      )}
      <Field label='HA, airmass'>
        <Value severity={warning ? 'error' : 'normal'}>
          {sky
            ? `${sky.hourAngle === undefined ? '-' : toShortHms(sky.hourAngle)}, ${
                sky.alt > 0 ? airmass(sky.alt).toFixed(3) : '-'
              }`
            : '-'}
        </Value>
      </Field>
      {warning && (
        <Typography variant='body2' role='alert' sx={{ color: 'error.main' }}>
          {warning}
        </Typography>
      )}
    </Box>
  );
}

function getLabel(target: Target, slew: Slew, format: AngleFormat) {
  const { system, position } = slew;
  if (!position) return '';
  const coordinates = position.map(
    (value, index) => formatCoordinate(value, system.axes[index], format).text
  );
  const date = target.date.trim() && ` ${target.date.trim()}`;
  return [target.name.trim(), coordinates.join(' '), `${system.label}${date}`]
    .filter(Boolean)
    .join(' · ');
}

/** The target. The options are below, using all the width of the grid of the window. */
export default function SlewPanel() {
  const observatory = useObservatory();
  const defaults = getDefaultTarget(observatory);
  const [target, setTarget] = React.useState(defaults);
  const [history, addToHistory] = useHistory(
    `slew.history.${observatory}`,
    DEFAULT_TARGET
  );
  const askWarnings = useWarnings();
  const format = useAngleFormat();
  // The command that is running, since the form can change in the meantime.
  const [sent, setSent] = React.useState<string | null>(null);
  const limits = getLimits(
    useTccKeywords(['tcc.AzLim', 'tcc.AltLim', 'tcc.RotLim'])
  );

  const slew = getSlew(target, observatory, limits);
  const { system, errors, command } = slew;
  const available = getAvailable(target, observatory);
  const isApo = observatory !== 'LCO';

  const change = (values: Partial<Target>) =>
    setTarget((current) => ({ ...current, ...values }));
  const getProps = (field: NumericField) => ({
    value: target[field],
    error: errors[field],
    onChange: (value: string) => change({ [field]: value }),
  });

  /** Both coordinates are often copied together. */
  const handlePaste = (event: React.ClipboardEvent) => {
    const text = event.clipboardData.getData('text');
    const pair = splitPair(text);
    if (!pair) return;
    event.preventDefault();
    const isDecimal = pair.every((value) => /^[+-]?[\d.]+$/.test(value));
    change({
      pos1: pair[0],
      pos2: pair[1],
      // Two decimal numbers are always in degrees.
      isHours: system.isHours && !isDecimal,
    });
  };

  const before = async () => {
    if (!command || !slew.position) return null;
    const { alt } = getHorizontal(
      system.name,
      slew.position,
      slew.equinox,
      observatory,
      Date.now() / 1000
    );
    const warning = getAltitudeWarning(alt, limits);
    const proceed = await askWarnings({
      title: 'Slew the telescope?',
      accept: 'Slew',
      command,
      warnings: warning ? [warning] : [],
    });
    if (proceed) {
      setSent(command);
      addToHistory({ label: getLabel(target, slew, format), value: target });
    }
    return proceed;
  };

  return (
    <>
      <Panel title='Slew' fill>
        <Stack spacing={1.5} sx={{ minHeight: '100%' }}>
          <Box sx={ROW}>
            {available.name && (
              <Input
                label='Name'
                placeholder='Optional'
                value={target.name}
                onChange={(name) => change({ name })}
              />
            )}
            <Stack
              direction='row'
              spacing={1}
              sx={available.name ? {} : { gridColumn: 'span 2' }}
            >
              <TextField
                select
                label='Coordinates'
                value={system.name}
                onChange={(event) =>
                  setTarget(
                    changeSystem(target, event.target.value, observatory)
                  )
                }
                slotProps={{
                  select: {
                    // Without the description.
                    renderValue: () => system.label,
                  },
                }}
                sx={{ flex: 1, minWidth: 0 }}
              >
                {getSystems(observatory).map(({ name, label, description }) => (
                  <MenuItem key={name} value={name} sx={{ display: 'block' }}>
                    {label}
                    <Typography
                      variant='body2'
                      component='div'
                      color='textSecondary'
                    >
                      {description}
                    </Typography>
                  </MenuItem>
                ))}
              </TextField>
              {system.date && (
                <Input
                  {...getProps('date')}
                  label={system.date.label}
                  placeholder={system.date.default?.toFixed(1) ?? 'Now'}
                  sx={{ width: 86, flexShrink: 0 }}
                />
              )}
            </Stack>
          </Box>
          <Box sx={ROW}>
            <Input
              {...getProps('pos1')}
              onChange={(value) =>
                setTarget((current) =>
                  changeFirstCoordinate(current, value, system)
                )
              }
              label={system.axes[0]}
              placeholder={
                system.isHours && target.isHours ? 'hh:mm:ss' : 'Degrees'
              }
              onPaste={handlePaste}
              unit={
                system.isHours ? (
                  <Tooltip title='Change between hours and degrees'>
                    <Button
                      size='small'
                      aria-label={`${system.axes[0]} in ${target.isHours ? 'hours' : 'degrees'}`}
                      onClick={() => change({ isHours: !target.isHours })}
                      sx={{ minWidth: 0, mr: -0.75 }}
                    >
                      {target.isHours ? 'Hours' : 'Deg'}
                    </Button>
                  </Tooltip>
                ) : (
                  '°'
                )
              }
            />
            <Input
              {...getProps('pos2')}
              label={system.axes[1]}
              placeholder='dd:mm:ss'
              onPaste={handlePaste}
              unit='°'
            />
          </Box>
          <Box sx={ROW}>
            {available.rotation && (
              <TextField
                select
                label='Rotation'
                value={target.rotation}
                onChange={(event) =>
                  change({ rotation: event.target.value as Rotation })
                }
              >
                {Object.entries(ROTATIONS).map(([value, text]) => (
                  <MenuItem
                    key={value}
                    value={value}
                    disabled={
                      system.name === 'mount' &&
                      (value === 'object' || value === 'horizon')
                    }
                  >
                    {text}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <Input
              {...getProps('angle')}
              label={isApo ? 'Rotator angle' : 'Position angle'}
              unit='°'
              disabled={!available.angle}
              placeholder={isApo ? undefined : 'Do not rotate'}
              title={isApo ? ROTATION_HELP[target.rotation] : undefined}
            />
            {available.screen && (
              <FormControlLabel
                label='Flat field screen'
                title='Also puts the screen in front of the telescope'
                control={
                  <Checkbox
                    size='small'
                    checked={target.screen}
                    onChange={(_, screen) => change({ screen })}
                  />
                }
                sx={{ alignSelf: 'end' }}
              />
            )}
          </Box>
          <Preview slew={slew} observatory={observatory} limits={limits} />
          {/* At the bottom, as in the other panel, which can be taller. */}
          <Stack spacing={1.5} sx={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <CommandText
              label='Slew command'
              command={sent ?? command}
              placeholder='Write the position to see the command'
            />
            <Stack direction='row' spacing={1}>
              <CommandButton
                variant='contained'
                startIcon={<Telescope size={15} />}
                command={() => sent ?? command ?? ''}
                abortCommand={isApo ? STOP_COMMAND : undefined}
                before={before}
                disabled={!command && !sent}
                onStateChange={(state) => {
                  if (state !== 'running') setSent(null);
                }}
                runningTooltip={
                  isApo
                    ? 'Click to stop the telescope'
                    : 'Click to stop waiting for the slew'
                }
              >
                Slew
              </CommandButton>
              <Button onClick={() => setTarget(defaults)}>Clear</Button>
              <HistoryMenu items={history} onSelect={setTarget} />
            </Stack>
          </Stack>
        </Stack>
      </Panel>
      {available.options && (
        <Box sx={{ gridColumn: '1 / -1', gridRow: 2 }}>
          <Options
            target={target}
            system={system}
            errors={errors}
            onChange={change}
          />
        </Box>
      )}
    </>
  );
}
