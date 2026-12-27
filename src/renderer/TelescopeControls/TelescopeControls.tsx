/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-26
 *  @Filename: TelescopeControls.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack, Typography } from '@mui/material';
import React from 'react';
import { getRawCommand } from 'renderer/Boss/bossIcc';
import {
  BosonHeader,
  CommandButton,
  Field,
  ObservatoryWindow,
  Panel,
  Value,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import {
  useFeedback,
  useIsCurrent,
  useIsExposing,
  useKeywords,
} from 'renderer/hooks';
import { getNumber, getString } from 'renderer/keywords';
import { useInterlocks } from 'renderer/plc';
import TelescopeBar, { TELESCOPE_KEYWORDS } from 'renderer/Slew/TelescopeBar';
import useWarnings from 'renderer/Slew/useWarnings';
import {
  getPosition,
  INIT_COMMAND,
  type Position,
  POSITION_IDS,
  type PositionId,
  type TelescopeState,
} from './positions';

const TITLE = 'Telescope controls';

const KEYWORDS = [
  ...TELESCOPE_KEYWORDS,
  'apo.encl25m',
  'boss.version',
  'mcp.semaphoreOwner',
] as const;

/** Commands for the controller of the BOSS cameras, with their names in it. */
const CAMERA_COMMANDS = [
  { name: 'startfillseq', raw: 'startfillseq', help: 'Start to fill the LN2' },
  { name: 'specstat', raw: 'specstat', help: 'Temperatures and ion pumps' },
  { name: 'ln2stat', raw: 'ln2stat', help: 'Status of the LN2' },
  { name: 'tcheck', raw: '1 tcheck 2 tcheck', help: 'Check the temperatures' },
];

/** Time for the brakes to clear after initialising the axes, in milliseconds. */
const BRAKE_TIME = 5000;

const sleep = (time: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, time);
  });

interface PositionRowProps {
  position: Position;
  /** Whether another command is moving the telescope. */
  disabled: boolean;
  /** Prepares the telescope, and returns whether it can move. */
  prepare: (id: PositionId) => Promise<string | null | false>;
  onRunningChange: (id: PositionId, isRunning: boolean) => void;
}

function PositionRow(props: PositionRowProps) {
  const { position, disabled, prepare, onRunningChange } = props;
  const { id, label, coordinates, command, blockedReason } = position;
  // The one that is sent, since the position can change in the meantime.
  const sent = React.useRef('');
  const [isRunning, setRunning] = React.useState(false);

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto 64px',
        alignItems: 'center',
        columnGap: 1.5,
        minHeight: 36,
      }}
    >
      <Typography variant='body2' color='textSecondary' noWrap>
        {label}
      </Typography>
      <Value>{coordinates}</Value>
      <CommandButton
        size='small'
        fullWidth
        aria-label={`Go to ${label}`}
        command={() => sent.current}
        before={async () => {
          const result = await prepare(id);
          if (!result) return result === null ? null : false;
          sent.current = result;
          return true;
        }}
        tooltip={blockedReason ?? `${INIT_COMMAND}, and then ${command}`}
        // The one that is running can be cancelled.
        disabled={!isRunning && (disabled || command === undefined)}
        onStateChange={(state) => {
          setRunning(state === 'running');
          onRunningChange(id, state === 'running');
        }}
      >
        Go
      </CommandButton>
    </Box>
  );
}

function Controls() {
  const keywords = useKeywords(KEYWORDS);
  const isCurrent = useIsCurrent();
  const interlocks = useInterlocks();
  const askWarnings = useWarnings();
  const { send, showError } = useFeedback();
  const isBossExposing = useIsExposing({ camera: 'boss' });

  const enclosure = keywords['apo.encl25m'];
  const axes = keywords['tcc.AxePos'];
  const owner = keywords['mcp.semaphoreOwner'];
  const isBrakeOn = interlocks.getState('alt_brake_en_stat');

  // Negative if the actor does not know it.
  const enclosureValue = getNumber(enclosure) ?? -1;
  const isOpen = enclosureValue < 0 ? undefined : enclosureValue > 0;
  const getAxis = (index: number) =>
    isCurrent(axes) ? getNumber(axes, index) : undefined;
  const telescope: TelescopeState = {
    isOpen: isCurrent(enclosure) ? isOpen : undefined,
    az: getAxis(0),
    alt: getAxis(1),
    rot: getAxis(2),
  };

  // They can change while the axes are initialised, or the user reads a question.
  const last = React.useRef({ telescope, isBrakeOn });
  React.useEffect(() => {
    last.current = { telescope, isBrakeOn };
  });

  /** Changes each time that the user stops the telescope. */
  const stops = React.useRef(0);
  const [running, setRunning] = React.useState<PositionId | null>(null);
  const [isStarting, setStarting] = React.useState(false);

  /** Initialises the axes. Returns whether the brakes are clear. */
  const initialise = async () => {
    if (!(await send(INIT_COMMAND, { showFailure: true }))) return false;
    const end = Date.now() + BRAKE_TIME;
    while (last.current.isBrakeOn && Date.now() < end) await sleep(200);
    if (!last.current.isBrakeOn) return true;
    showError('The altitude brake is on. Clear it and try again.');
    return false;
  };

  const prepare = async (id: PositionId) => {
    const { label, command, warnings } = getPosition(id, telescope);
    if (!command) return false;
    const stop = stops.current;
    const accepted = await askWarnings({
      title: `Go to ${label}?`,
      accept: 'Go',
      // Always ask, since these are large moves with only one click.
      description: 'This initialises the axes and moves the telescope.',
      command,
      warnings,
    });
    if (!accepted) return null;
    // Do not move after a stop, even if it was during the initialisation.
    if (stop !== stops.current) return null;
    if (!(await initialise())) return false;
    if (stop !== stops.current) return null;

    // Something may have changed while the user was reading the question.
    const now = getPosition(id, last.current.telescope);
    const problem =
      now.blockedReason ??
      now.warnings.find((warning) => !warnings.includes(warning));
    if (problem) {
      showError(problem);
      return false;
    }
    return command;
  };

  const version = isCurrent(keywords['boss.version'])
    ? getString(keywords['boss.version'])
    : undefined;

  return (
    <>
      <BosonHeader>
        <WindowTitle>{TITLE}</WindowTitle>
      </BosonHeader>
      <TelescopeBar
        keywords={keywords}
        observatory='APO'
        onStop={() => {
          stops.current += 1;
        }}
      />
      <WindowContent sx={{ p: 2 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gridTemplateRows: 'auto 1fr',
            gap: 1.5,
            '& > :first-of-type': { gridRow: '1 / -1' },
          }}
        >
          <Panel title='Go to' note='Az, alt, rot in degrees'>
            {POSITION_IDS.map((id) => (
              <PositionRow
                key={id}
                position={getPosition(id, telescope)}
                disabled={isStarting || (running !== null && running !== id)}
                prepare={prepare}
                onRunningChange={(changed, isRunning) =>
                  setRunning((current) =>
                    isRunning ? changed : current === changed ? null : current
                  )
                }
              />
            ))}
          </Panel>
          <Panel
            title='Axes'
            actions={
              <CommandButton
                size='small'
                command={INIT_COMMAND}
                before={async () => {
                  const accepted = await askWarnings({
                    title: 'Initialise the axes?',
                    accept: 'Initialise',
                    command: INIT_COMMAND,
                    warnings: ['This stops the telescope.'],
                  });
                  // `null` is that the user cancelled it.
                  return accepted;
                }}
                tooltip={INIT_COMMAND}
                disabled={running !== null}
                onStateChange={(state) => setStarting(state === 'running')}
              >
                Initialise
              </CommandButton>
            }
          >
            <Field label='Enclosure'>
              <Value current={isCurrent(enclosure)}>
                {isOpen === undefined ? 'Unknown' : isOpen ? 'Open' : 'Closed'}
              </Value>
            </Field>
            <Field label='Altitude brake'>
              <Value severity={isBrakeOn ? 'warning' : 'normal'}>
                {isBrakeOn === undefined ? 'Unknown' : isBrakeOn ? 'On' : 'Off'}
              </Value>
            </Field>
            <Field label='Semaphore'>
              <Value current={isCurrent(owner)}>
                {getString(owner) || '?'}
              </Value>
            </Field>
          </Panel>
          <Panel title='BOSS cameras' note='The replies are in the log'>
            <Stack
              direction='row'
              useFlexGap
              sx={{ flexWrap: 'wrap', gap: 0.75, pt: 0.5 }}
            >
              {CAMERA_COMMANDS.map(({ name, raw, help }) => {
                const command = getRawCommand(raw, version);
                return (
                  <CommandButton
                    key={name}
                    size='small'
                    command={command}
                    requireConfirmation={isBossExposing}
                    tooltip={`${help}: ${command}`}
                    sx={{ textTransform: 'none' }}
                  >
                    {name}
                  </CommandButton>
                );
              })}
            </Stack>
          </Panel>
        </Box>
      </WindowContent>
    </>
  );
}

/** Initialises the axes at APO, and moves the telescope to fixed positions. */
export default function TelescopeControls() {
  return (
    <ObservatoryWindow title={TITLE} observatory='APO'>
      <Controls />
    </ObservatoryWindow>
  );
}
