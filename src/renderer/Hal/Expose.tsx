/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Expose.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Button, Stack, Typography } from '@mui/material';
import React from 'react';
import { type Keyword } from 'renderer/api';
import { CommandButton } from 'renderer/components';
import {
  useCommand,
  useFeedback,
  useIsMacroRunning,
  useKeywordListener,
  useKeywords,
  useObservatory,
} from 'renderer/hooks';
import { getStrings } from 'renderer/keywords';
import { getExposeCommand } from './commands';
import CountNotice from './CountNotice';
import { estimateExposure, getExposureState } from './exposure';
import ExposureProgress from './ExposureProgress';
import { Field, Option } from './Fields';
import MacroSection from './MacroSection';
import MacroStepper from './MacroStepper';
import { EXPOSE_DEFAULTS } from './macros';
import PauseResumeButton from './PauseResumeButton';
import StageSelect from './StageSelect';
import useStageSelection from './useStageSelection';

function StopExposures() {
  const { state, onClick } = useCommand({
    command: 'hal abort-exposures',
    requireConfirmation: true,
  });

  return (
    <Button color='error' aria-busy={state === 'running'} onClick={onClick}>
      Stop exposures
    </Button>
  );
}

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
  const [apogeeReads, setApogeeReads] = React.useState(
    EXPOSE_DEFAULTS.apogeeReads
  );
  const [bossTime, setBossTime] = React.useState(EXPOSE_DEFAULTS.bossExptime);
  const [count, setCount] = React.useState(EXPOSE_DEFAULTS.count);
  const [pairs, setPairs] = React.useState(EXPOSE_DEFAULTS.pairs);
  const [newCount, setNewCount] = React.useState<string | null>(null);

  const isRunning = useIsMacroRunning('expose');
  const observatory = useObservatory();
  const selection = useStageSelection('expose', isRunning, true);
  const actorStages = useActorStages();
  const { send } = useFeedback();
  const keywords = useKeywords([
    'hal.exposure_state_apogee',
    'hal.exposure_state_boss',
    'hal.expose_is_paused',
  ]);
  const pausedKeyword = keywords['hal.expose_is_paused'];
  const paused = Boolean(pausedKeyword?.values[0]);

  const { stages } = selection;
  const options = { stages, bossTime, apogeeReads, count, pairs };
  const estimate = estimateExposure(options, observatory);

  const changeCount = (value: string) => {
    setCount(value);
    if (!isRunning) return;
    // HAL would also change the exposure time to the one for the synced stages.
    const running = { ...options, stages: selection.beforeSync };
    void send(getExposeCommand(running, value)).then((succeeded) => {
      if (succeeded) setNewCount(value);
    });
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
        running={state.current > 0 && isRunning && !paused}
      />
    );
  };

  return (
    <MacroSection
      title='Expose'
      color='info'
      locked={locked}
      unlockedActions={<StopExposures />}
      actions={
        <>
          {isRunning && <PauseResumeButton macro='expose' />}
          <CommandButton
            command={getExposeCommand(options)}
            abortCommand='hal expose --stop'
            isRunning={isRunning}
          >
            Run
          </CommandButton>
        </>
      }
    >
      <Stack spacing={1.25}>
        <Stack
          direction='row'
          useFlexGap
          spacing={1.5}
          sx={{ flexWrap: 'wrap', alignItems: 'flex-end' }}
        >
          <StageSelect
            macro='expose'
            selected={stages}
            onChange={selection.select}
            autoMode
            disabled={isRunning}
          />
          {(stages.length === 0 || stages.includes('expose_boss')) && (
            <Field
              label='BOSS exp (s)'
              value={bossTime}
              onChange={setBossTime}
              disabled={isRunning}
              width={110}
            />
          )}
          {!stages.includes('expose_boss') &&
            stages.includes('expose_apogee') && (
              <Field
                label='AP reads'
                type='number'
                value={apogeeReads}
                onChange={setApogeeReads}
                disabled={isRunning}
              />
            )}
          <Field
            label='Count'
            type='number'
            value={count}
            onChange={changeCount}
            width={70}
          />
          <Option
            label='Pairs'
            checked={pairs}
            onChange={setPairs}
            disabled={isRunning}
          />
        </Stack>
        {isRunning ? (
          <Stack spacing={0.5}>
            {progress('BOSS', 'boss', keywords['hal.exposure_state_boss'])}
            {progress(
              'APOGEE',
              'apogee',
              keywords['hal.exposure_state_apogee']
            )}
          </Stack>
        ) : (
          <Stack
            direction='row'
            useFlexGap
            spacing={3}
            sx={{ flexWrap: 'wrap', justifyContent: 'center' }}
          >
            {[estimate.boss, estimate.apogee].map(
              (text) =>
                text && (
                  <Typography key={text} variant='caption'>
                    {text}
                  </Typography>
                )
            )}
          </Stack>
        )}
        <MacroStepper macro='expose' />
      </Stack>
      <CountNotice count={newCount} onClose={() => setNewCount(null)} />
    </MacroSection>
  );
}
