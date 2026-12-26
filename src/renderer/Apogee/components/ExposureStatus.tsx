/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ExposureStatus.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { LinearProgress } from '@mui/material';
import React from 'react';
import { Panel, Value } from 'renderer/components';
import {
  useIsCurrent,
  useKeywordListener,
  useKeywords,
  useNow,
} from 'renderer/hooks';
import {
  getDitherPosition,
  getDitherState,
  getExposureText,
  isApogeeExposing,
} from '../status';
import {
  formatDuration,
  getExposureProgress,
  initialUtrState,
  utrReducer,
} from '../utr';
import { toNumber } from '../values';
import Row from './Row';

/** The exposure, its reads, and the dither. */
export default function ExposureStatus() {
  const keywords = useKeywords([
    'apogee.exposureState',
    'apogee.utrReadTime',
    'apogee.ditherPosition',
    'apogee.ditherIndexer',
    'apogee.ditherLimitSwitch',
  ]);
  const isCurrent = useIsCurrent();

  const [{ read }, dispatch] = React.useReducer(utrReducer, initialUtrState);
  useKeywordListener(['apogee.exposureState', 'apogee.utrReadState'], dispatch);

  const exposure = keywords['apogee.exposureState'];
  const readTime = keywords['apogee.utrReadTime'];
  const position = keywords['apogee.ditherPosition'];
  const indexer = keywords['apogee.ditherIndexer'];
  const limits = keywords['apogee.ditherLimitSwitch'];

  const duration = toNumber(readTime?.values[0]) ?? 0;
  const timed = read?.state.toLowerCase() === 'reading' && duration > 0;
  const now = useNow(timed ? 100 : null);
  const elapsed = timed
    ? Math.min(duration, Math.max(0, (now - read.keyword.date) / 1000))
    : 0;

  const exposing =
    isCurrent(exposure) &&
    isCurrent(read?.keyword) &&
    isApogeeExposing(exposure?.values);
  const { percent, remaining } = getExposureProgress(
    exposing ? read : null,
    duration,
    elapsed
  );

  const pixels = getDitherPosition(position?.values, indexer?.values);
  const state = getDitherState(indexer?.values, limits?.values);

  return (
    <Panel
      title='Exposure'
      note={remaining > 0 && `${formatDuration(remaining)} remaining`}
    >
      <Row label='Status'>
        <Value current={isCurrent(exposure)}>
          {getExposureText(exposure?.values)}
        </Value>
      </Row>
      <Row label='UTR read'>
        <Value current={isCurrent(read?.keyword)}>
          {read ? `${read.state} ${read.readNum} of ${read.nReads}` : '?'}
          {timed && `: ${elapsed.toFixed(1)} of ${duration.toFixed(1)} s`}
        </Value>
      </Row>
      <Row label='Dither'>
        <Value current={isCurrent(position)} severity={pixels.severity}>
          {pixels.text}
        </Value>
        <Value
          current={isCurrent(indexer) && isCurrent(limits)}
          severity={state.severity}
        >
          {state.text}
        </Value>
      </Row>
      {/* Always in the window, so that its height does not change. */}
      <LinearProgress
        variant='determinate'
        aria-label='Exposure progress'
        value={percent}
        sx={{ mt: 0.75, '& .MuiLinearProgress-bar': { transition: 'none' } }}
      />
    </Panel>
  );
}
