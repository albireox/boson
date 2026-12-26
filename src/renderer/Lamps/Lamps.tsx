/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: Lamps.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Stack } from '@mui/material';
import { RefreshCw } from 'lucide-react';
import React from 'react';
import {
  BosonHeader,
  CommandButton,
  CommandIconButton,
  DeviceControl,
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
import {
  ALL_OFF_COMMAND,
  AXES_KEYWORD,
  formatAltitude,
  getLamp,
  getLampCommand,
  LAMP_IDS,
  LAMP_KEYWORDS,
  SCREEN_KEYWORD,
  STATUS_COMMAND,
} from './status';

/**
 * The TCS only has a command that toggles its lamp, and the TCC finishes `ff on` and
 * `ff off` before knowing the new state. Another command sent before that could do the
 * opposite. This is longer than `PollTimeIdle` in lcoTCC, in milliseconds.
 */
const TCS_DELAY = 7000;

const ALL = 'all';

function LampsView() {
  const keywords = useKeywords([
    ...LAMP_KEYWORDS,
    AXES_KEYWORD,
    SCREEN_KEYWORD,
  ]);
  const isCurrent = useIsCurrent();
  const isExposing = useIsExposing();
  const { confirm } = useFeedback();

  // The lamps with a command that has not finished.
  const [running, setRunning] = React.useState<ReadonlySet<string>>(new Set());
  const [isTcsWaiting, setTcsWaiting] = React.useState(false);

  React.useEffect(() => {
    if (!isTcsWaiting) return undefined;
    const timer = window.setTimeout(() => setTcsWaiting(false), TCS_DELAY);
    return () => window.clearTimeout(timer);
  }, [isTcsWaiting]);

  const handleRunning = (id: string, isRunning: boolean) => {
    if (running.has(id) === isRunning) return;
    setRunning((current) => {
      const next = new Set(current);
      if (isRunning) next.add(id);
      else next.delete(id);
      return next;
    });
    if (!isRunning && (id === 'tcs' || id === ALL)) setTcsWaiting(true);
  };

  // The state is not known until the actors send it.
  const current = Object.fromEntries(
    Object.entries(keywords).map(([name, keyword]) => [
      name,
      isCurrent(keyword) ? keyword : undefined,
    ])
  );

  const askAllOff = async () => {
    if (!isExposing) return true;
    const accepted = await confirm({
      title: 'Turn off all the lamps?',
      message: 'A spectrograph is exposing, and this can ruin the exposure.',
      accept: 'Turn off',
    });
    return accepted || null;
  };

  const isAllRunning = running.has(ALL);

  return (
    <>
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Lamps</WindowTitle>
        <CommandIconButton
          Icon={RefreshCw}
          label='Update the status'
          runningLabel='Updating the status'
          command={STATUS_COMMAND}
        />
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Panel
          title='Lamps'
          actions={
            <CommandButton
              size='small'
              command={ALL_OFF_COMMAND}
              before={askAllOff}
              disabled={!isAllRunning && (running.size > 0 || isTcsWaiting)}
              onStateChange={(state) => handleRunning(ALL, state === 'running')}
            >
              All off
            </CommandButton>
          }
        >
          <Stack>
            {LAMP_IDS.map((id) => {
              const lamp = getLamp(id, current);
              return (
                <DeviceControl
                  key={id}
                  name={lamp.name}
                  nameWidth={112}
                  tone={lamp.tone}
                  text={lamp.text}
                  disabled={isAllRunning || (id === 'tcs' && isTcsWaiting)}
                  onRunningChange={(isRunning) => handleRunning(id, isRunning)}
                  choices={[true, false].map((on) => ({
                    text: on ? 'On' : 'Off',
                    label: `Turn ${on ? 'on' : 'off'} the ${lamp.label}`,
                    command: getLampCommand(id, on),
                    isSelected: lamp.isOn === on,
                  }))}
                />
              );
            })}
          </Stack>
          <Box
            sx={{ borderTop: 1, borderColor: 'divider', mt: 0.75, pt: 0.75 }}
          >
            <Field label='Telescope altitude'>
              <Value current={isCurrent(keywords[AXES_KEYWORD])}>
                {formatAltitude(keywords[AXES_KEYWORD], 1)}
              </Value>
            </Field>
            <Field label='Screen altitude'>
              <Value current={isCurrent(keywords[SCREEN_KEYWORD])}>
                {formatAltitude(keywords[SCREEN_KEYWORD])}
              </Value>
            </Field>
          </Box>
        </Panel>
      </WindowContent>
    </>
  );
}

/** The calibration lamps at LCO. At APO they are in the MCP window. */
export default function Lamps() {
  return (
    <ObservatoryWindow title='Lamps' observatory='LCO'>
      <LampsView />
    </ObservatoryWindow>
  );
}
