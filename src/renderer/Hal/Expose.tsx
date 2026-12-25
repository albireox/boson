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

  const hasBoss = stages.length === 0 || stages.includes('expose_boss');
  const hasApogee = stages.includes('expose_apogee');

  return (
    <Section
      title='Expose'
      color='info'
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
              value={bossTime}
              onChange={setBossTime}
              disabled={isRunning}
              width={186}
            />
          )}
          {!hasBoss && hasApogee && (
            <Field
              label='Reads'
              type='number'
              value={apogeeReads}
              onChange={setApogeeReads}
              disabled={isRunning}
              width={114}
            />
          )}
          <Field
            label='Count'
            type='number'
            value={count}
            onChange={changeCount}
            width={104}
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
      <CountNotice count={newCount} onClose={() => setNewCount(null)} />
    </Section>
  );
}
