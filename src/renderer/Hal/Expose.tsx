/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Expose.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { X } from 'lucide-react';
import React from 'react';
import { type Keyword } from 'renderer/api';
import {
  CommandButton,
  SegmentedControl,
  type SegmentedControlProps,
} from 'renderer/components';
import {
  useFeedback,
  useIsCurrent,
  useIsMacroRunning,
  useKeyword,
  useKeywordListener,
  useKeywords,
  useObservatory,
  useStageStatus,
  useStore,
} from 'renderer/hooks';
import { getStrings } from 'renderer/keywords';
import ChangeNotice from './ChangeNotice';
import {
  type ExposeOptions,
  getExposeCommand,
  getExposeErrors,
  getInstruments,
} from './commands';
import { estimateExposure, getExposureState } from './exposure';
import ExposureProgress from './ExposureProgress';
import { Field, Option } from './Fields';
import PauseResumeButton from './PauseResumeButton';
import Section from './Section';
import StageButtons from './StageButtons';
import { getExposeStages, getRunningStages } from './stages';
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

const INSTRUMENTS = {
  both: 'Both',
  expose_boss: 'BOSS',
  expose_apogee: 'APOGEE',
};
const TIMES = { auto: 'Auto', manual: 'Manual' };

interface ChoiceProps extends SegmentedControlProps {
  tooltip: string;
  disabled: boolean;
}

function Choice({ tooltip, disabled, ...props }: ChoiceProps) {
  return (
    <Tooltip title={tooltip} placement='top'>
      <span>
        <Box inert={disabled} sx={{ opacity: disabled ? 0.5 : 1 }}>
          <SegmentedControl {...props} />
        </Box>
      </span>
    </Tooltip>
  );
}

/** What the user writes. `null` for the default values in the preferences. */
interface Form {
  autoTimes: boolean;
  bossTime: string | null;
  /** If only APOGEE exposes. */
  apogeeReads: string | null;
  /** With both instruments. Empty to match the BOSS time. */
  matchedReads: string;
  count: string;
  pairs: boolean;
}

const DEFAULT_FORM: Form = {
  autoTimes: true,
  bossTime: null,
  apogeeReads: null,
  matchedReads: '',
  count: '1',
  pairs: true,
};

export default function Expose({ locked }: { locked: boolean }) {
  const [defaultReads] = useStore<number>('hal.apogeeReads');
  const [defaultTime] = useStore<number>('hal.bossExposureTime');
  const [form, setForm] = React.useState(DEFAULT_FORM);
  // The changes while the macro is running, which are not sent until the user asks for it.
  const [draft, setDraft] = React.useState<Form | null>(null);
  const [isSending, setIsSending] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

  const isRunning = useIsMacroRunning('expose');
  const observatory = useObservatory();
  const selection = useStageSelection('expose', isRunning);
  const runningStages = getRunningStages('expose', useStageStatus('expose'));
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

  if (!isRunning && draft !== null) setDraft(null);
  const values = draft ?? form;
  const change = (newValues: Partial<Form>) =>
    (isRunning ? setDraft : setForm)({ ...values, ...newValues });

  // While it runs, the instruments that HAL reports, which cannot be changed.
  const isKnown = isRunning && runningStages.length > 0;
  const stages = getExposeStages(isKnown ? runningStages : selection.stages);
  const isApogeeOnly = stages.length === 1 && stages[0] === 'expose_apogee';
  const options: ExposeOptions = {
    stages,
    autoTimes: values.autoTimes,
    // Also if the fields are empty.
    bossTime: values.bossTime?.trim() || `${defaultTime}`,
    apogeeReads: isApogeeOnly
      ? values.apogeeReads?.trim() || `${defaultReads}`
      : values.matchedReads,
    count: values.count,
    pairs: values.pairs,
  };
  const { hasBoss, hasApogee, isManual } = getInstruments(options);
  const errors = getExposeErrors(options);
  const estimate = estimateExposure(options, observatory);
  const command = getExposeCommand(options);

  const getPlaceholder = (exposes: boolean, manual: string) =>
    exposes ? (isManual ? manual : 'Auto') : '–';

  const modify = async () => {
    const newCommand = getExposeCommand(options, true);
    if (!draft || !newCommand || isSending) return;
    const accepted = await confirm({
      title: 'Change the exposures?',
      message: (
        <>
          The exposures that have already started do not change. HAL does not
          remember the other options, so they are sent again with the values in
          this window. Check that they are the same if somebody else started the
          macro.
          <Typography variant='caption' component='div' sx={{ pt: 1 }}>
            {newCommand}
          </Typography>
        </>
      ),
      accept: 'Change',
    });
    if (!accepted) return;
    setIsSending(true);
    const succeeded = await send(newCommand, { showFailure: true });
    setIsSending(false);
    if (succeeded) {
      setForm(draft);
      setDraft(null);
      setNotice('The exposures have been changed');
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') void modify();
    if (event.key === 'Escape') setDraft(null);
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

  return (
    <Section
      title='Expose'
      color='info'
      running={isRunning && isCurrent(runningMacros)}
      locked={locked}
      controls={
        <>
          <Choice
            label='Instruments'
            tooltip={
              isRunning
                ? 'The instruments cannot be changed while the macro is running'
                : 'The instruments that expose'
            }
            options={INSTRUMENTS}
            value={stages[0] ?? 'both'}
            onChange={(value) =>
              selection.select([value === 'both' ? 'all' : value])
            }
            disabled={isRunning}
          />
          <Choice
            label='Exposure times'
            tooltip={
              hasBoss
                ? 'With Auto, HAL sets the exposure times for the design'
                : 'HAL only sets the exposure times if BOSS exposes'
            }
            options={TIMES}
            value={isManual ? 'manual' : 'auto'}
            onChange={(value) => change({ autoTimes: value === 'auto' })}
            disabled={!hasBoss || isSending}
          />
        </>
      }
      moreControls={
        <>
          {/* Always visible, so that the others do not move. */}
          <Field
            label='BOSS time'
            unit={isManual && hasBoss ? 's' : undefined}
            value={
              isManual && hasBoss ? (values.bossTime ?? `${defaultTime}`) : ''
            }
            placeholder={getPlaceholder(hasBoss, `${defaultTime}`)}
            onChange={(bossTime) => change({ bossTime })}
            onKeyDown={handleKeyDown}
            error={errors.bossTime}
            disabled={!isManual || !hasBoss || isSending}
            width={132}
          />
          <Field
            label='APOGEE reads'
            value={
              !isManual || !hasApogee
                ? ''
                : isApogeeOnly
                  ? (values.apogeeReads ?? `${defaultReads}`)
                  : values.matchedReads
            }
            placeholder={getPlaceholder(
              hasApogee,
              isApogeeOnly ? `${defaultReads}` : 'Match'
            )}
            title={
              isApogeeOnly
                ? 'For each dither'
                : 'For each dither. If it is empty they match the BOSS time'
            }
            onChange={(reads) =>
              change(
                isApogeeOnly ? { apogeeReads: reads } : { matchedReads: reads }
              )
            }
            onKeyDown={handleKeyDown}
            error={errors.apogeeReads}
            disabled={!isManual || !hasApogee || isSending}
            width={158}
          />
          <Field
            label='Count'
            type='number'
            value={values.count}
            onChange={(count) => change({ count })}
            onKeyDown={handleKeyDown}
            error={errors.count}
            disabled={isSending}
            width={104}
          />
          <Option
            label='Pairs'
            checked={values.pairs}
            onChange={(pairs) => change({ pairs })}
            disabled={isRunning}
          />
          {draft && (
            <>
              <Button
                variant='contained'
                disabled={command === null}
                loading={isSending}
                onClick={() => void modify()}
              >
                Set
              </Button>
              <Tooltip title='Discard the changes'>
                <span>
                  <IconButton
                    aria-label='Discard the changes'
                    disabled={isSending}
                    onClick={() => setDraft(null)}
                  >
                    <X size={16} />
                  </IconButton>
                </span>
              </Tooltip>
            </>
          )}
          <ChangeNotice text={notice} onClose={() => setNotice(null)} />
        </>
      }
      actions={
        <>
          {isRunning && <PauseResumeButton macro='expose' />}
          <CommandButton
            command={command ?? ''}
            tooltip={command ?? 'Some of the values are not valid'}
            disabled={!isRunning && command === null}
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
          // They are selected with the instruments.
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
            (isManual
              ? [estimate.boss, estimate.apogee]
              : ['HAL sets the exposure times']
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
