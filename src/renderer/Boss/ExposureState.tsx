/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ExposureState.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { LinearProgress } from '@mui/material';
import { Field, Panel, Value } from 'renderer/components';
import { useIsCurrent, useKeywords, useNow } from 'renderer/hooks';
import { getNumber, getString } from 'renderer/keywords';
import {
  canAbort,
  FILE_NUMBER_OFFSET,
  getAbortCommands,
  getExposeCommand,
  getExposeProblem,
  isExposureActive,
} from './bossIcc';
import ExposeForm from './ExposeForm';
import {
  CURRENT_KEYWORD,
  formatCurrent,
  formatLast,
  LAST_KEYWORD,
} from './lastExposure';
import { getExposureProgress } from './status';

/** The state of the exposure at APO, and the form to take one. */
export default function ExposureState() {
  const keywords = useKeywords([
    'boss.exposureState',
    'boss.exposureId',
    'boss.version',
    CURRENT_KEYWORD,
    LAST_KEYWORD,
  ]);
  const isCurrent = useIsCurrent();
  const keyword = keywords['boss.exposureState'];
  const current = isCurrent(keyword);
  const currentKeyword = current ? keyword : undefined;
  const exposure = isCurrent(keywords[CURRENT_KEYWORD])
    ? keywords[CURRENT_KEYWORD]
    : undefined;
  const note = isExposureActive(currentKeyword)
    ? formatCurrent(getNumber(exposure), exposure, FILE_NUMBER_OFFSET)
    : formatLast(
        getNumber(keywords['boss.exposureId']),
        keywords[LAST_KEYWORD],
        FILE_NUMBER_OFFSET
      );
  // The actor may have been updated, or gone back to the previous version, since then.
  const version = isCurrent(keywords['boss.version'])
    ? getString(keywords['boss.version'])
    : undefined;

  const counting = getExposureProgress(keyword?.values, 0).counting;
  const now = useNow(counting ? 100 : null);
  const { label, paused, timed, percent, remaining } = getExposureProgress(
    keyword?.values,
    keyword ? (now - keyword.date) / 1000 : 0
  );

  return (
    <Panel title='Exposure' note={note}>
      <Field label='Status'>
        <Value current={current} severity={paused ? 'warning' : 'normal'}>
          {label}
          {timed && `, ${remaining.toFixed(1)} s remaining`}
        </Value>
      </Field>
      {/* Always in the window, so that its height does not change. */}
      <LinearProgress
        variant='determinate'
        aria-label='Exposure progress'
        value={timed ? percent : 0}
        sx={{
          mt: 0.75,
          '& .MuiLinearProgress-bar': { transition: 'none' },
        }}
      />
      <ExposeForm
        getCommand={(exposure) => getExposeCommand(exposure, version)}
        problem={getExposeProblem(currentKeyword, version)}
        abortCommands={getAbortCommands(version)}
        canAbort={canAbort(currentKeyword)}
      />
    </Panel>
  );
}
