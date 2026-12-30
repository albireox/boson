/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-25
 *  @Filename: LcoBoss.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box } from '@mui/material';
import { RefreshCw } from 'lucide-react';
import React from 'react';
import type { Keyword } from 'renderer/api';
import {
  CommandButton,
  DeviceControl,
  Field,
  HeaderIconButton,
  Panel,
  Value,
} from 'renderer/components';
import { useFeedback, useIsCurrent, useKeywords } from 'renderer/hooks';
import { getNumber, getString } from 'renderer/keywords';
import Columns from './Columns';
import EnvironmentPanel from './EnvironmentPanel';
import ExposeForm from './ExposeForm';
import {
  CURRENT_KEYWORD,
  formatCurrent,
  formatLast,
  LAST_KEYWORD,
} from './lastExposure';
import LcoCollimator from './LcoCollimator';
import {
  ABORT_COMMANDS,
  ACKNOWLEDGE_COMMAND,
  canAbort,
  ENVIRONMENT_KEYWORDS,
  formatVolts,
  getAirPressure,
  getCameraState,
  getExposeCommand,
  getExposeProblem,
  getFan,
  getFanCommand,
  getLastNumber,
  getMechanism,
  getMechanismCommand,
  getPowerState,
  getProblems,
  getReadings,
  isExposureActive,
  MECHANISMS,
  STATUS_COMMANDS,
} from './yao';

/** Asks for the state of the cameras and of the specMech, which are two commands. */
export function UpdateButton() {
  const { send } = useFeedback();
  const [isRunning, setRunning] = React.useState(false);

  const update = async () => {
    setRunning(true);
    await Promise.allSettled(STATUS_COMMANDS.map((command) => send(command)));
    setRunning(false);
  };

  return (
    <HeaderIconButton
      Icon={RefreshCw}
      label={isRunning ? 'Updating the status' : 'Update the status'}
      aria-busy={isRunning}
      // It is not disabled, because then the tooltip does not work.
      active={isRunning}
      onClick={() => {
        if (!isRunning) void update();
      }}
    />
  );
}

/** Only the keywords that are reliable. */
function useCurrentKeywords(
  names: readonly string[]
): Record<string, Keyword | undefined> {
  const keywords = useKeywords(names);
  const isCurrent = useIsCurrent();
  return Object.fromEntries(
    Object.entries(keywords).map(([name, keyword]) => [
      name,
      isCurrent(keyword) ? keyword : undefined,
    ])
  );
}

function Exposure() {
  const keywords = useKeywords([
    'yao.sp2_status_names',
    'yao.next_exposure_no',
    'yao.sp2_last_exposure_no',
    CURRENT_KEYWORD,
    LAST_KEYWORD,
  ]);
  const isCurrent = useIsCurrent();

  const names = keywords['yao.sp2_status_names'];
  const currentNames = isCurrent(names) ? names : undefined;
  const state = getCameraState(names);
  const power = getPowerState(names);
  const exposure = keywords[CURRENT_KEYWORD];
  const next = keywords['yao.next_exposure_no'];
  const last = keywords[LAST_KEYWORD];
  const number = getLastNumber(
    keywords['yao.sp2_last_exposure_no'],
    last,
    next,
    currentNames
  );
  const note = isExposureActive(currentNames)
    ? formatCurrent(
        // Despite its name, it is that of the exposure that has started.
        isCurrent(next) ? getNumber(next) : undefined,
        isCurrent(exposure) ? exposure : undefined
      )
    : formatLast(number, last);

  return (
    <Panel title='Exposure' note={note}>
      <Field label='Status'>
        <Value current={isCurrent(names)} severity={state.severity}>
          {state.label}
        </Value>
      </Field>
      <Field label='CCD power'>
        <Value current={isCurrent(names)} severity={power.severity}>
          {power.label}
        </Value>
      </Field>
      <ExposeForm
        getCommand={getExposeCommand}
        problem={getExposeProblem(currentNames)}
        abortCommands={ABORT_COMMANDS}
        canAbort={canAbort(currentNames)}
        hasCount
      />
    </Panel>
  );
}

function SpecMech() {
  const keywords = useCurrentKeywords([
    'yao.shutter',
    'yao.hartmann_left',
    'yao.hartmann_right',
    'yao.air_pressure',
    'yao.fan',
    'yao.power_supply_volts',
    'yao.specMech_version',
  ]);
  const version = getString(keywords['yao.specMech_version']);
  const airPressure = keywords['yao.air_pressure'];
  const volts = keywords['yao.power_supply_volts'];
  const air = getAirPressure(airPressure);
  const fan = getFan(keywords['yao.fan']);

  return (
    <Panel
      title='specMech'
      note={version && `Version ${version}`}
      actions={
        // It is always shown, because yao does not have a keyword for this.
        <CommandButton
          size='small'
          command={ACKNOWLEDGE_COMMAND}
          tooltip='Acknowledge that the specMech has restarted. It does not accept other commands until then'
        >
          Acknowledge
        </CommandButton>
      }
    >
      {MECHANISMS.map((id) => {
        const mechanism = getMechanism(id, keywords);
        return (
          <DeviceControl
            key={id}
            name={mechanism.name}
            nameWidth={104}
            tone={mechanism.tone}
            text={mechanism.text}
            camera='boss'
            choices={[true, false].map((open) => ({
              text: open ? 'Open' : 'Close',
              label: `${open ? 'Open' : 'Close'} the ${mechanism.label}`,
              command: getMechanismCommand(id, open),
              isSelected: mechanism.isOpen === open,
            }))}
          />
        );
      })}
      <DeviceControl
        name={fan.name}
        nameWidth={104}
        tone={fan.tone}
        text={fan.text}
        camera='boss'
        choices={[true, false].map((on) => ({
          text: on ? 'On' : 'Off',
          label: `Turn ${on ? 'on' : 'off'} the ${fan.label}`,
          command: getFanCommand(on),
          isSelected: fan.isOn === on,
        }))}
      />
      <Box sx={{ borderTop: 1, borderColor: 'divider', mt: 0.75, pt: 0.75 }}>
        <Field label='Air pressure'>
          <Value current={airPressure !== undefined} severity={air.severity}>
            {air.label}
          </Value>
        </Field>
        <Field label='Power supply'>
          <Value current={volts !== undefined}>{formatVolts(volts)}</Value>
        </Field>
      </Box>
    </Panel>
  );
}

function Environment() {
  const keywords = useKeywords(ENVIRONMENT_KEYWORDS);
  const problems = getProblems(useCurrentKeywords(ENVIRONMENT_KEYWORDS));

  return (
    <EnvironmentPanel
      readings={getReadings(keywords)}
      problems={problems}
      isError
    />
  );
}

/** The BOSS spectrograph at LCO, from the keywords of `yao`. */
export default function LcoBoss() {
  return (
    <Columns
      first={
        <>
          <Exposure />
          <SpecMech />
        </>
      }
      second={
        <>
          <Environment />
          <LcoCollimator />
        </>
      }
    />
  );
}
