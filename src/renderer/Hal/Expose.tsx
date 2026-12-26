/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Expose.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Stack, Typography } from '@mui/material';
import React from 'react';
import { type Keyword } from 'renderer/api';
import { CommandButton } from 'renderer/components';
import {
  useFeedback,
  useIsCurrent,
  useIsMacroRunning,
  useKeyword,
  useKeywordListener,
  useKeywords,
  useObservatory,
  useStore,
} from 'renderer/hooks';
import { getStrings } from 'renderer/keywords';
import { getExposeCommand } from './commands';
import CountField from './CountField';
import { estimateExposure, getExposureState } from './exposure';
import ExposureProgress from './ExposureProgress';
import { Field, Option } from './Fields';
import { EXPOSE_DEFAULTS } from './macros';
import PauseResumeButton from './PauseResumeButton';
import Section from './Section';
import StageButtons from './StageButtons';
import StageMode from './StageMode';
import useStageSelection from './useStageSelection';

/** The stages of the expose macro that HAL is running. Empty if not known. */
function useActorStages() {
  const [stages, setStages] = React.useState<string[]>([]);
  useKeywordListener(['hal.stages'], (keyword) => {
    const [macro, ...rest] = getStrings(keyword);
    if (macro === 'expose') setStages(rest.filter(Boolean));
  });
  return stages;
}

export default function Expose({ locked }: { locked: boolean }) {
  const [defaultReads] = useStore<number>('hal.apogeeReads');
  const [defaultTime] = useStore<number>('hal.bossExposureTime');
  // What the user typed, instead of the values in the preferences.
  const [typedReads, setTypedReads] = React.useState<string | null>(null);
  const [typedTime, setTypedTime] = React.useState<string | null>(null);
  const [count, setCount] = React.useState(EXPOSE_DEFAULTS.count);
  const [pairs, setPairs] = React.useState(EXPOSE_DEFAULTS.pairs);

  const isRunning = useIsMacroRunning('expose');
  const observatory = useObservatory();
  const selection = useStageSelection('expose', isRunning, true);
  const actorStages = useActorStages();
  const { confirm, send } = useFeedback();
  const keywords = useKeywords([
    'hal.exposure_state_apogee',
    'hal.exposure_state_boss',
    'hal.expose_is_paused',
  ]);
  const pausedKeyword = keywords['hal.expose_is_paused'];
  const paused = Boolean(pausedKeyword?.values[0]);
  const isCurrent = useIsCurrent();
  const runningMacros = useKeyword('hal.running_macros');

  const { stages } = selection;
  const options = {
    stages,
    // Also if the fields are empty.
    bossTime: typedTime?.trim() || `${defaultTime}`,
    apogeeReads: typedReads?.trim() || `${defaultReads}`,
    count,
    pairs,
  };
  const estimate = estimateExposure(options, observatory);

  const modifyCount = async (newCount: string) => {
    // HAL would also change the exposure time to the one for the synced stages.
    const running = { ...options, stages: selection.beforeSync };
    const command = getExposeCommand(running, newCount);
    const accepted = await confirm({
      title: 'Change the number of exposures?',
      message: (
        <>
          HAL does not remember the other options of the exposures, so they are
          sent again with the values in this window. Check that they are the
          same if somebody else started them.
          <Typography variant='caption' component='div' sx={{ pt: 1 }}>
            {command}
          </Typography>
        </>
      ),
      accept: 'Change',
    });
    return accepted && (await send(command, { showFailure: true }));
  };

  const progress = (
    label: string,
    camera: 'boss' | 'apogee',
    keyword: Keyword | undefined
  ) => {
    const state = getExposureState(keyword, camera);
    const included =
      actorStages.length === 0 || actorStages.includes(`expose_${camera}`);
    if (!keyword || !state || !included) return null;
    return (
      <ExposureProgress
        label={label}
        state={state}
        // The time paused does not count.
        since={Math.max(keyword.date, pausedKeyword?.date ?? 0)}
        running={
          state.current > 0 && isRunning && !paused && isCurrent(keyword)
        }
        current={isCurrent(keyword)}
      />
    );
  };

  const hasBoss = stages.length === 0 || stages.includes('expose_boss');
  const hasApogee = stages.includes('expose_apogee');

  return (
    <Section
      title='Expose'
      color='info'
      running={isRunning && isCurrent(runningMacros)}
      locked={locked}
      controls={
        <>
          <StageMode
            selected={stages}
            onChange={selection.select}
            autoMode
            disabled={isRunning}
          />
          {hasBoss && (
            <Field
              label='BOSS exposure time'
              unit='s'
              value={typedTime ?? `${defaultTime}`}
              onChange={setTypedTime}
              disabled={isRunning}
              width={186}
            />
          )}
          {!hasBoss && hasApogee && (
            <Field
              label='Reads'
              type='number'
              value={typedReads ?? `${defaultReads}`}
              onChange={setTypedReads}
              disabled={isRunning}
              width={114}
            />
          )}
          <CountField
            value={count}
            onChange={setCount}
            isRunning={isRunning}
            onModify={modifyCount}
          />
          <Option
            label='Pairs'
            checked={pairs}
            onChange={setPairs}
            disabled={isRunning}
          />
        </>
      }
      actions={
        <>
          {isRunning && <PauseResumeButton macro='expose' />}
          <CommandButton
            command={getExposeCommand(options)}
            abortCommand='hal expose --stop'
            isRunning={isRunning}
            runningText='Stop'
            runningColor='error'
          >
            Run
          </CommandButton>
        </>
      }
    >
      <Stack direction='row' spacing={2} sx={{ alignItems: 'center' }}>
        <StageButtons
          macro='expose'
          selected={stages}
          onChange={selection.select}
          disabled={isRunning || locked}
        />
        <Stack spacing={0.5} sx={{ width: '50%', flexShrink: 0 }}>
          {isRunning ? (
            <>
              {progress('BOSS', 'boss', keywords['hal.exposure_state_boss'])}
              {progress(
                'APOGEE',
                'apogee',
                keywords['hal.exposure_state_apogee']
              )}
            </>
          ) : (
            (stages.includes('auto')
              ? ['HAL sets the exposure times']
              : [estimate.boss, estimate.apogee]
            ).map(
              (text) =>
                text && (
                  <Typography
                    key={text}
                    variant='caption'
                    color='textSecondary'
                  >
                    {text}
                  </Typography>
                )
            )
          )}
        </Stack>
      </Stack>
    </Section>
  );
}
